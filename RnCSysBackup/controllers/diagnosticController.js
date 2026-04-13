import { Diagnostic } from "../models/diagnosticModel.js";
import { JobOrder } from "../models/jobOrderModel.js";
import { User } from "../models/userModel.js";
import { bucket } from "../models/db.js";

// Get diagnostic page for technician
export const diagnosticPage = async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.redirect("/login");
    }

    const technician = await User.findById(req.session.userId);
    if (!technician || technician.role !== "technician") {
      return res.redirect("/login");
    }

    res.render("diagnostic-form", {
      technician: technician,
      success: false,
      errorMessage: ""
    });
  } catch (err) {
    console.error("Diagnostic page error:", err);
    res.status(500).send("Error loading diagnostic page");
  }
};

// Validate job order exists
export const validateJobOrder = async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.json({ success: false, message: "Unauthorized" });
    }

    const { jobOrderId } = req.body;

    // Find job order
    const jobOrder = await JobOrder.findById(jobOrderId);
    if (!jobOrder) {
      return res.json({ success: false, message: "Job Order not found" });
    }

    // Check if it belongs to the technician
    if (jobOrder.technicianId !== req.session.userId) {
      return res.json({ success: false, message: "This job order doesn't belong to you" });
    }

    // Check if diagnostic already exists
    const existingDiagnostic = await Diagnostic.findByJobOrderId(jobOrderId);
    if (existingDiagnostic) {
      return res.json({ 
        success: false, 
        message: "Diagnostic already exists for this job order",
        diagnosticId: existingDiagnostic.id 
      });
    }

    // Return job order details
    res.json({
      success: true,
      jobOrder: {
        id: jobOrder.id,
        customerName: jobOrder.customerName,
        customerAddress: jobOrder.customerAddress,
        customerNumber: jobOrder.customerNumber,
        deviceType: jobOrder.deviceType,
        brandModel: jobOrder.brandModel,
        problems: jobOrder.selectedProblems
      }
    });
  } catch (err) {
    console.error("Validate job order error:", err);
    res.json({ success: false, message: "Error validating job order" });
  }
};

// Submit diagnostic form
export const submitDiagnostic = async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    // For multipart/form-data, files are in req.files and other fields in req.body
    const files = req.files || {};

    // Debug: log incoming content type and keys to help diagnose 400 errors
    try {
      console.debug('SubmitDiagnostic: content-type=', req.headers['content-type']);
      console.debug('SubmitDiagnostic: body keys=', Object.keys(req.body || {}));
      console.debug('SubmitDiagnostic: files keys=', Object.keys(files || {}));
    } catch (e) { console.warn('Debug log error', e.message); }

    // Extract fields (may be strings when sent via form-data)
    let {
      jobOrderId,
      images,
      videoData,
      materials,
      estimatedCost,
      estimatedDurationDate,
      notes,
      deviceModel,
      submissionDate
    } = req.body;

    // Parse materials if sent as JSON string
    if (typeof materials === "string" && materials.trim().length) {
      try {
        materials = JSON.parse(materials);
      } catch (e) {
        // fallback: split by comma into simple array
        materials = materials.split(",").map(s => s.trim()).filter(Boolean);
      }
    }

    // Debug: print parsed field values to help trace 400 validation errors
    try {
      console.debug('SubmitDiagnostic: parsed jobOrderId=', jobOrderId);
      console.debug('SubmitDiagnostic: parsed estimatedCost (raw)=', estimatedCost, 'type=', typeof estimatedCost);
      console.debug('SubmitDiagnostic: parsed estimatedDurationDate=', estimatedDurationDate);
      console.debug('SubmitDiagnostic: parsed deviceModel=', deviceModel);
      console.debug('SubmitDiagnostic: parsed submissionDate=', submissionDate);
      console.debug('SubmitDiagnostic: parsed materials=', Array.isArray(materials) ? materials.length + ' items' : materials);
      console.debug('SubmitDiagnostic: uploaded files keys=', Object.keys(files || {}).join(', '));
      if (files.images && Array.isArray(files.images)) console.debug('SubmitDiagnostic: files.images count=', files.images.length);
      if (files.video && Array.isArray(files.video)) console.debug('SubmitDiagnostic: files.video count=', files.video.length);
    } catch (e) { console.warn('SubmitDiagnostic debug error:', e && e.message); }

    // Helper to upload a file buffer to Firebase Storage and return public URL
    const uploadFileToBucket = async (fileObj, folder = "diagnostics") => {
      const safeName = (fileObj.originalname || "file").replace(/\s+/g, "_");
      const filename = `${folder}/${Date.now()}-${Math.random().toString(36).substr(2,9)}-${safeName}`;
      const fileRef = bucket.file(filename);
      await fileRef.save(fileObj.buffer, { metadata: { contentType: fileObj.mimetype } });
      try { await fileRef.makePublic(); } catch (err) { console.warn("makePublic failed:", err.message); }
      return `https://storage.googleapis.com/${bucket.name}/${filename}`;
    };

    // Build image URLs either from uploaded files or from request body
    let imageUrls = [];
    if (files.images && Array.isArray(files.images) && files.images.length > 0) {
      for (const f of files.images) {
        const url = await uploadFileToBucket(f, "diagnostics/images");
        imageUrls.push(url);
      }
    } else if (images) {
      if (typeof images === "string") {
        try { imageUrls = JSON.parse(images); } catch (e) { imageUrls = [images]; }
      } else if (Array.isArray(images)) {
        imageUrls = images;
      }
    }

    // Helper to convert data URL (data:<mime>;base64,...) to buffer + mimetype
    const dataURLToBuffer = (dataURL) => {
      if (!dataURL || typeof dataURL !== 'string') return null;
      const matches = dataURL.match(/^data:(.+);base64,(.+)$/);
      if (!matches) return null;
      const mime = matches[1];
      const b64 = matches[2];
      const buffer = Buffer.from(b64, 'base64');
      return { buffer, mime };
    };

    // If imageUrls contains data-URL strings or objects with .data, upload them to Firebase
    if (Array.isArray(imageUrls) && imageUrls.length > 0) {
      const processed = [];
      for (const item of imageUrls) {
        try {
          // string data URL
          if (typeof item === 'string' && item.startsWith('data:')) {
            const conv = dataURLToBuffer(item);
            if (conv) {
              const synthetic = { originalname: 'image.jpg', mimetype: conv.mime, buffer: conv.buffer };
              const url = await uploadFileToBucket(synthetic, 'diagnostics/images');
              processed.push(url);
              continue;
            }
          }

          // object with { name, data }
          if (item && typeof item === 'object' && item.data) {
            const conv = dataURLToBuffer(item.data);
            const name = item.name || 'image.jpg';
            if (conv) {
              const synthetic = { originalname: name, mimetype: conv.mime, buffer: conv.buffer };
              const url = await uploadFileToBucket(synthetic, 'diagnostics/images');
              processed.push(url);
              continue;
            }
            // if it already contains url field
            if (item.url) {
              processed.push(item.url);
              continue;
            }
          }

          // If it's already a URL string
          if (typeof item === 'string') {
            processed.push(item);
            continue;
          }
        } catch (e) {
          console.warn('Failed to process an image item for upload:', e.message);
        }
      }
      imageUrls = processed;
    }

    // Video handling (optional) - support uploaded file, data-URL or existing URL
    let videoUrl = null;
    if (files.video && Array.isArray(files.video) && files.video[0]) {
      videoUrl = await uploadFileToBucket(files.video[0], "diagnostics/videos");
    } else if (videoData) {
      // videoData may be a data URL or an object
      if (typeof videoData === 'string' && videoData.startsWith('data:')) {
        const conv = dataURLToBuffer(videoData);
        if (conv) {
          const synthetic = { originalname: 'video.mp4', mimetype: conv.mime, buffer: conv.buffer };
          videoUrl = await uploadFileToBucket(synthetic, 'diagnostics/videos');
        } else {
          videoUrl = videoData;
        }
      } else if (videoData && typeof videoData === 'object' && videoData.data) {
        const conv = dataURLToBuffer(videoData.data);
        if (conv) {
          const synthetic = { originalname: videoData.name || 'video.mp4', mimetype: conv.mime, buffer: conv.buffer };
          videoUrl = await uploadFileToBucket(synthetic, 'diagnostics/videos');
        } else if (videoData.url) {
          videoUrl = videoData.url;
        }
      } else {
        videoUrl = videoData;
      }
    }

    // Normalize estimatedCost if string
    if (typeof estimatedCost === "string") {
      estimatedCost = estimatedCost.trim();
      estimatedCost = estimatedCost === "" ? null : (isNaN(Number(estimatedCost)) ? estimatedCost : Number(estimatedCost));
    }

    // Validation: require jobOrderId, images (>=3), estimatedCost, estimatedDurationDate, deviceModel
    if (!jobOrderId || !estimatedCost || !estimatedDurationDate || !deviceModel) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    if (!Array.isArray(imageUrls) || imageUrls.length < 3) {
      return res.status(400).json({ success: false, message: "At least 3 images are required (5 recommended)" });
    }

    // Get technician details
    const technician = await User.findById(req.session.userId);
    if (!technician || technician.role !== "technician") {
      return res.status(403).json({ success: false, message: "Only technicians can submit diagnostics" });
    }

    // Verify job order
    const jobOrder = await JobOrder.findById(jobOrderId);
    if (!jobOrder || jobOrder.technicianId !== req.session.userId) {
      return res.status(403).json({ success: false, message: "Invalid job order" });
    }

    // Check for existing diagnostic
    const existingDiagnostic = await Diagnostic.findByJobOrderId(jobOrderId);
    if (existingDiagnostic) {
      return res.status(400).json({ success: false, message: "Diagnostic already exists for this job order" });
    }

    // Generate Diagnostic ID and formatted date
    const diagnosticId = `DIA-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    const now = new Date();
    const formattedNow = now.toLocaleString('en-PH', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    });

    const diagnosticData = {
      diagnosticId: diagnosticId,
      jobOrderId: jobOrderId,
      technicianId: req.session.userId,
      technicianName: technician.name,
      technicianEmail: technician.email,
      customerName: jobOrder.customerName,
      customerAddress: jobOrder.customerAddress,
      customerNumber: jobOrder.customerNumber,
      deviceType: jobOrder.deviceType,
      brandModel: jobOrder.brandModel,
      problems: jobOrder.selectedProblems,
      images: imageUrls,
      videoData: videoUrl,
      materials: materials,
      estimatedCost: estimatedCost,
      estimatedDurationDate: estimatedDurationDate,
      notes: notes || "",
      submittedDate: submissionDate || formattedNow,
      deviceModel: deviceModel,
      status: "Pending"
    };

    const diagnostic = await Diagnostic.create(diagnosticData);

    // Update job order history
    const diagnosticHistory = jobOrder.diagnosticHistory || [];
    diagnosticHistory.push({
      diagnosticId: diagnosticId,
      submittedDate: formattedNow,
      status: "Pending",
      materialCount: Array.isArray(materials) ? materials.length : (materials ? 1 : 0),
      estimatedCost: estimatedCost
    });

    await JobOrder.update(jobOrderId, {
      status: "Diagnostic",
      diagnosticId: diagnosticId,
      diagnosticHistory: diagnosticHistory,
      lastDiagnosticDate: formattedNow
    });

    res.json({ success: true, message: "Diagnostic submitted successfully", diagnosticId: diagnostic.id, diagnostic: diagnostic });
  } catch (err) {
    console.error("Submit diagnostic error:", err);
    res.status(500).json({ success: false, message: "Error submitting diagnostic: " + err.message });
  }
};

// Get technician diagnostics
export const getTechnicianDiagnostics = async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const technician = await User.findById(req.session.userId);
    if (!technician || technician.role !== "technician") {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    const diagnostics = await Diagnostic.findByTechnicianId(req.session.userId);
    res.json({
      success: true,
      diagnostics: diagnostics || []
    });
  } catch (err) {
    console.error("Get technician diagnostics error:", err);
    res.status(500).json({
      success: false,
      message: "Error retrieving diagnostics"
    });
  }
};

// Get single diagnostic
export const getDiagnosticById = async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const { diagnosticId } = req.params;
    const diagnostic = await Diagnostic.findById(diagnosticId);

    if (!diagnostic) {
      return res.status(404).json({ success: false, message: "Diagnostic not found" });
    }

    // Check authorization
    const user = await User.findById(req.session.userId);
    if (user.role === "technician" && diagnostic.technicianId !== req.session.userId) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    res.json({
      success: true,
      diagnostic: diagnostic
    });
  } catch (err) {
    console.error("Get diagnostic error:", err);
    res.status(500).json({
      success: false,
      message: "Error retrieving diagnostic"
    });
  }
};

// Update diagnostic
export const updateDiagnostic = async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const { diagnosticId } = req.params;
    const updateData = req.body;

    const diagnostic = await Diagnostic.findById(diagnosticId);
    if (!diagnostic) {
      return res.status(404).json({ success: false, message: "Diagnostic not found" });
    }

    // Check authorization
    if (diagnostic.technicianId !== req.session.userId) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    // Only allow updates if status is "Pending"
    if (diagnostic.status !== "Pending") {
      return res.status(400).json({
        success: false,
        message: "Cannot update diagnostic after it has been reviewed"
      });
    }

    const updated = await Diagnostic.update(diagnosticId, updateData);
    res.json({
      success: true,
      diagnostic: updated
    });
  } catch (err) {
    console.error("Update diagnostic error:", err);
    res.status(500).json({
      success: false,
      message: "Error updating diagnostic"
    });
  }
};

// Delete diagnostic
export const deleteDiagnostic = async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ success: false, message: "Unauthorized - Please login" });
    }

    const { diagnosticId } = req.params;
    console.log("Delete diagnostic request - ID:", diagnosticId);
    console.log("Session userId:", req.session.userId);
    
    const diagnostic = await Diagnostic.findById(diagnosticId);
    console.log("Found diagnostic:", diagnostic);

    if (!diagnostic) {
      return res.status(404).json({ success: false, message: "Diagnostic not found" });
    }

    // Check authorization
    console.log("Diagnostic technicianId:", diagnostic.technicianId);
    console.log("Session userId:", req.session.userId);
    if (diagnostic.technicianId !== req.session.userId) {
      return res.status(403).json({ success: false, message: "Unauthorized - You can only delete your own diagnostics" });
    }

    // Only allow deletion if status is "Pending"
    console.log("Diagnostic status:", diagnostic.status);
    if (diagnostic.status !== "Pending") {
      return res.status(400).json({
        success: false,
        message: "Cannot delete diagnostic after it has been reviewed. Current status: " + diagnostic.status
      });
    }

    // Get job order to update history
    const jobOrder = await JobOrder.findById(diagnostic.jobOrderId);
    console.log("Found job order:", jobOrder);
    
    let diagnosticHistory = jobOrder.diagnosticHistory || [];
    diagnosticHistory = diagnosticHistory.filter(d => d.diagnosticId !== diagnostic.diagnosticId);

    // Reset job order status and remove diagnostic ID
    const updateData = {
      status: "Request Submitted",
      diagnosticHistory: diagnosticHistory
    };

    // If this was the last diagnostic, clear diagnosticId
    if (jobOrder.diagnosticId === diagnostic.diagnosticId) {
      updateData.diagnosticId = null;
      updateData.lastDiagnosticDate = null;
    }

    await JobOrder.update(diagnostic.jobOrderId, updateData);
    console.log("Job order updated");
    
    await Diagnostic.delete(diagnosticId);
    console.log("Diagnostic deleted");
    
    res.json({
      success: true,
      message: "Diagnostic deleted successfully"
    });
  } catch (err) {
    console.error("Delete diagnostic error:", err);
    res.status(500).json({
      success: false,
      message: "Error deleting diagnostic: " + err.message
    });
  }
};

// Get diagnostic list page for technician
export const diagnosticListPage = async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.redirect("/login");
    }

    const technician = await User.findById(req.session.userId);
    if (!technician || technician.role !== "technician") {
      return res.redirect("/login");
    }

    res.render("diagnostic-list", {
      technician: technician,
      success: false,
      errorMessage: ""
    });
  } catch (err) {
    console.error("Diagnostic list page error:", err);
    res.status(500).send("Error loading diagnostic list page");
  }
};
