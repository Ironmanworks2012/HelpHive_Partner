// firebase.js - Complete Firebase configuration and authentication
// Import Firebase services from CDN
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { 
    getFirestore, 
    doc, 
    setDoc, 
    getDoc,
    updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// MY Firebase config (keep it safe!)
const firebaseConfig = {
    apiKey: "AIzaSyCa35LVrptVR8pIDFnczX-nOFbFukTYkJQ",
    authDomain: "helphive-92080.firebaseapp.com",
    projectId: "helphive-92080",
    storageBucket: "helphive-92080.firebasestorage.app",
    messagingSenderId: "800090479847",
    appId: "1:800090479847:web:4fb21e58e7d582b2b25642"

};


// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
const db = getFirestore(app);

// --- INPUT VALIDATION FUNCTIONS ---
function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function validatePhone(phone) {
    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    return phoneRegex.test(phone.replace(/\D/g, ''));
}

function validatePassword(password) {
    return password.length >= 6;
}

// --- SIGNUP FUNCTION ---
document.querySelector("#signupForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    
    // Get form values
    const name = document.querySelector("#name")?.value.trim() || '';
    const email = document.querySelector("#email")?.value.trim() || '';
    const phone = document.querySelector("#phone")?.value.trim() || '';
    const profession = document.querySelector("#profession")?.value || '';
    const password = document.querySelector("#password")?.value || '';
    const confirmPassword = document.querySelector("#confirmPassword")?.value || '';

    // Validation
    if (!name || !email || !phone || !profession || !password || !confirmPassword) {
        alert("❌ Please fill in all fields");
        return;
    }

    if (!validateEmail(email)) {
        alert("❌ Please enter a valid email address");
        return;
    }

    if (!validatePhone(phone)) {
        alert("❌ Please enter a valid phone number");
        return;
    }

    if (!validatePassword(password)) {
        alert("❌ Password must be at least 6 characters long");
        return;
    }

    if (password !== confirmPassword) {
        alert("❌ Passwords do not match");
        return;
    }

    // Show loading state
    submitBtn.textContent = "Creating Account...";
    submitBtn.disabled = true;

    try {
        // 1. Create User in Firebase Authentication
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // 2. Create corresponding User Document in Firestore
        await setDoc(doc(db, "users", user.uid), {
            uid: user.uid,
            name,
            email,
            phone,
            profession,
            photoURL: "",
            createdAt: new Date(),
            monthlyEarnings: 0,
            totalEarnings: 0,
            activeJobs: 0,
            completedJobs: 0,
            lastLogin: new Date()
        });

        alert("✅ Account created successfully! Redirecting to login...");
        window.location.href = "login.html";
    } catch (error) {
        console.error("Signup Error:", error);
        let message = "An error occurred during signup.";
        
        if (error.code === 'auth/email-already-in-use') {
            message = "This email is already registered. Please use a different email or login.";
        } else if (error.code === 'auth/weak-password') {
            message = "Password is too weak. Please choose a stronger password.";
        } else if (error.code === 'auth/invalid-email') {
            message = "Invalid email address format.";
        } else if (error.code === 'auth/network-request-failed') {
            message = "Network error. Please check your internet connection.";
        }
        
        alert(`❌ Signup Failed: ${message}`);
    } finally {
        // Reset button state
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
});

// --- LOGIN FUNCTION ---
document.querySelector("#loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    
    const email = document.querySelector("#loginEmail")?.value.trim() || '';
    const password = document.querySelector("#loginPassword")?.value || '';

    // Validation
    if (!email || !password) {
        alert("❌ Please fill in all fields");
        return;
    }

    if (!validateEmail(email)) {
        alert("❌ Please enter a valid email address");
        return;
    }

    // Show loading state
    submitBtn.textContent = "Logging in...";
    submitBtn.disabled = true;

    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        // Update last login timestamp in Firestore
        try {
            await updateDoc(doc(db, "users", user.uid), {
                lastLogin: new Date()
            });
        } catch (firestoreError) {
            console.warn("Could not update last login timestamp:", firestoreError);
        }
        
        alert("✅ Login successful! Redirecting to dashboard...");
        window.location.href = "dashboard.html";
    } catch (error) {
        console.error("Login Error:", error);
        let message = "An error occurred during login.";
        
        if (error.code === 'auth/user-not-found') {
            message = "No account found with this email. Please sign up first.";
        } else if (error.code === 'auth/wrong-password') {
            message = "Incorrect password. Please try again.";
        } else if (error.code === 'auth/invalid-email') {
            message = "Invalid email address format.";
        } else if (error.code === 'auth/user-disabled') {
            message = "This account has been disabled. Please contact support.";
        } else if (error.code === 'auth/network-request-failed') {
            message = "Network error. Please check your internet connection.";
        }
        
        alert(`⚠️ Login Failed: ${message}`);
    } finally {
        // Reset button state
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
});

// --- AUTH STATE LISTENER ---
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is signed in
        console.log("User is logged in:", user.email);
        
        // Store user info in localStorage for quick access
        localStorage.setItem('currentUser', JSON.stringify({
            uid: user.uid,
            email: user.email
        }));
    } else {
        // User is signed out
        console.log("User is logged out");
        localStorage.removeItem('currentUser');
    }
});

// --- GET CURRENT USER DATA ---
async function getCurrentUserData() {
    const user = auth.currentUser;
    if (!user) return null;
    
    try {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists()) {
            return userDoc.data();
        }
        return null;
    } catch (error) {
        console.error("Error getting user data:", error);
        return null;
    }
}

// --- LOGOUT FUNCTION ---
async function logoutUser() {
    try {
        await signOut(auth);
        alert("Logged out successfully!");
        window.location.href = "login.html";
    } catch (error) {
        console.error("Logout Error:", error);
        alert("Error during logout. Please try again.");
    }
}

// Attach logout to global scope for use in other pages
window.logoutUser = logoutUser;

// --- CHECK AUTH PROTECTION ---
function requireAuth(redirectTo = "login.html") {
    if (!auth.currentUser) {
        alert("Please log in to access this page.");
        window.location.href = redirectTo;
        return false;
    }
    return true;
}

// Export for use in other files
export { 
    auth, 
    db, 
    getCurrentUserData, 
    logoutUser, 
    requireAuth,
    validateEmail,
    validatePhone,
    validatePassword
};