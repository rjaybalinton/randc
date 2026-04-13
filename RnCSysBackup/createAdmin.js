import admin from "firebase-admin";
import bcrypt from "bcrypt";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
//fgfg
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serviceAccountPath = path.join(__dirname, "models/rnccc-99392-firebase-adminsdk-fbsvc-be3f8a4972.json");
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: serviceAccount.project_id,
});

const db = admin.firestore();

async function createAdminAccount() {
  try {
    // Admin account details
    const adminEmail = "admin@ranctech.com";
    const adminPassword = "Admin@12345";
    const adminName = "System Administrator";

    // Check if admin already exists
    const usersCollection = db.collection("users");
    const snap = await usersCollection.where("email", "==", adminEmail).limit(1).get();
    
    if (!snap.empty) {
      console.log("Admin account with this email already exists!");
      process.exit(1);
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    // Create admin account
    const newAdmin = await usersCollection.add({
      name: adminName,
      email: adminEmail,
      password: hashedPassword,
      role: "admin",
      status: "active",
      createdAt: new Date(),
      phone: "",
      specialty: "System Administrator"
    });

    console.log("✅ Admin account created successfully!");
    console.log("📧 Email:", adminEmail);
    console.log("🔐 Password:", adminPassword);
    console.log("🆔 Admin ID:", newAdmin.id);
    console.log("\n🚀 You can now login to the admin dashboard at: http://localhost:3172/login");

    process.exit(0);
  } catch (error) {
    console.error("❌ Error creating admin account:", error.message);
    process.exit(1);
  }
}

createAdminAccount();
