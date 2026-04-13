import admin from "firebase-admin";
import bcrypt from "bcrypt";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serviceAccountPath = path.join(__dirname, "models/rnccc-99392-firebase-adminsdk-fbsvc-be3f8a4972.json");
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: serviceAccount.project_id,
});

const db = admin.firestore();

async function createNewAdminAccount() {
  try {
    // New admin account details
    const adminEmail = "admin2@ranctech.com";
    const adminPassword = "Admin2@12345";
    const adminName = "System Admin 2";

    // Check if admin already exists
    const usersCollection = db.collection("users");
    const snap = await usersCollection.where("email", "==", adminEmail).limit(1).get();
    if (!snap.empty) {
      console.log("❌ Admin account already exists!");
      return;
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    // Create admin account
    await usersCollection.add({
      name: adminName,
      email: adminEmail,
      password: hashedPassword,
      role: "admin",
      status: "active",
      createdAt: new Date(),
      phone: "",
      specialty: "System Administrator"
    });

    console.log("✅ New admin account created successfully!");
    console.log("📧 Email: " + adminEmail);
    console.log("🔑 Password: " + adminPassword);
  } catch (error) {
    console.error("❌ Failed to create admin account:", error.message);
  }
}

createNewAdminAccount();
