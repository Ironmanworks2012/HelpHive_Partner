// PARTNER SIDE: js/dashboard.js - Updated with profile section
import { auth, db } from "../firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

console.log("🔥 PARTNER: Dashboard.js loaded successfully!");

onAuthStateChanged(auth, async (user) => {
    console.log("🔑 PARTNER: Auth state changed:", user ? "User logged in" : "No user");

    if (user) {
        console.log("👤 PARTNER: User logged in with UID:", user.uid);
        await loadUserData(user.uid);
    } else {
        console.log("❌ PARTNER: No user logged in - redirecting to login");
        alert("You have been successfully logged out. Please login to continue.");
        window.location.href = "login.html";
    }
});

async function loadUserData(userId) {
    console.log("📥 PARTNER: Loading user data for:", userId);

    try {
        const userDocRef = doc(db, "users", userId);
        const userDoc = await getDoc(userDocRef);
        console.log("📄 PARTNER: User document exists:", userDoc.exists());

        if (userDoc.exists()) {
            const userData = userDoc.data();
            console.log("✅ PARTNER: User data retrieved:", userData);
            updateDashboard(userData);
        } else {
            console.log("❌ PARTNER: No user data found in Firestore!");
            alert("Profile not found! Please complete your profile setup.");
            window.location.href = "profile.html";
        }
    } catch (error) {
        console.error("💥 PARTNER: Error loading user data:", error);
        alert("Error loading profile data: " + error.message);
    }
}

function updateDashboard(userData) {
    console.log("🎨 PARTNER: Updating dashboard with:", userData);

    // Update the existing dashboard-user section (your current section)
    document.getElementById('dashName').textContent = userData.name || 'Partner Name';
    document.getElementById('dashProfession').textContent = `Profession: ${userData.profession || 'Not specified'}`;
    document.getElementById('dashEmail').textContent = `Email: ${userData.email || 'Not specified'}`;
    document.getElementById('workerName').textContent = userData.name || 'Partner';

    // Update user photo if available in the existing section
    const dashPhoto = document.getElementById('dashPhoto');
    if (dashPhoto && userData.photoURL) {
        dashPhoto.src = userData.photoURL;
    }

    // Update the NEW profile header section (if it exists)
    updateProfileHeader(userData);

    // Update earnings and stats
    document.getElementById('monthlyEarnings').textContent = `₹${userData.monthlyEarnings || 0}`;
    document.getElementById('totalEarnings').textContent = `₹${userData.totalEarnings || 0}`;
    document.getElementById('activeJobs').textContent = userData.activeJobs || 0;
    document.getElementById('completedJobs').textContent = userData.completedJobs || 0;

    console.log("✅ PARTNER: Dashboard update completed!");
}

// Function to update the new profile header section
function updateProfileHeader(userData) {
    // Check if the new profile header elements exist
    const dashboardName = document.getElementById('dashboardName');
    const dashboardProfession = document.getElementById('dashboardProfession');
    const dashboardLocation = document.getElementById('dashboardLocation');
    const dashboardEmail = document.getElementById('dashboardEmail');
    const dashboardPhoto = document.getElementById('dashboardPhoto');

    // Update if elements exist
    if (dashboardName) dashboardName.textContent = userData.name || 'Partner Name';
    if (dashboardProfession) dashboardProfession.textContent = `Profession: ${userData.profession || 'Not specified'}`;
    if (dashboardLocation) dashboardLocation.textContent = `Location: ${userData.location || 'Not specified'}`;
    if (dashboardEmail) dashboardEmail.textContent = `Email: ${userData.email || 'Not specified'}`;
    if (dashboardPhoto && userData.photoURL) {
        dashboardPhoto.src = userData.photoURL;
    }

    console.log("📋 PARTNER: Profile header updated");
}

// Logout functionality
document.addEventListener('DOMContentLoaded', function() {
    console.log("✅ PARTNER: DOM fully loaded");

    const logoutLink = document.querySelector('a[href="login.html"]');
    if (logoutLink) {
        logoutLink.addEventListener('click', function(e) {
            e.preventDefault();
            if (confirm('Are you sure you want to logout?')) {
                auth.signOut().then(() => {
                    console.log("✅ PARTNER: User signed out successfully");
                    window.location.href = "login.html";
                }).catch((error) => {
                    console.error("❌ PARTNER: Error signing out:", error);
                });
            }
        });
    }
});

console.log("🎯 PARTNER: dashboard.js initialization complete");