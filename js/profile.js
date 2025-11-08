// PARTNER SIDE: js/profile.js - Profile management
import { auth, db } from "../firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

console.log("✅ PARTNER: profile.js loaded");

// DOM element references
const nameField = document.getElementById("name");
const emailField = document.getElementById("email");
const phoneField = document.getElementById("phone");
const locationField = document.getElementById("location");
const professionSelect = document.getElementById("profileProfession");
const profileForm = document.getElementById("profileForm");
const profilePreview = document.getElementById("profilePreview");
const logoutBtn = document.getElementById("logoutBtn");
const loadingOverlay = document.getElementById("loadingOverlay");
const successMessage = document.getElementById("successMessage");

// Safety check for required DOM elements
if (!profileForm || !professionSelect) {
    console.error("❌ Required DOM elements not found");
}

// Profession images map
const professionImages = {
    Electrician: "images/professions/electrician.png",
    Plumber: "images/professions/plumber.png",
    Maid: "images/professions/maid.png",
    Painter: "images/professions/painter.png",
    Tutor: "images/professions/Tutor.png",
    Cleaner: "images/professions/maid.png",
    Carpenter: "images/professions/carpenter.png",
    Cook: "images/professions/cook.png",
};

// Service pricing configuration with maximum limits
const SERVICE_PRICING_LIMITS = {
    Electrician: { min: 100, max: 800, default: 400 },
    Plumber: { min: 100, max: 700, default: 350 },
    Maid: { min: 80, max: 600, default: 300 },
    Cleaner: { min: 80, max: 600, default: 300 },
    Painter: { min: 150, max: 900, default: 500 },
    Carpenter: { min: 120, max: 750, default: 400 },
    Tutor: { min: 200, max: 1200, default: 500 },
    Cook: { min: 150, max: 1000, default: 400 }
};

// Loading functions
function showLoading(message = "Loading...") {
    if (loadingOverlay) {
        loadingOverlay.style.display = "flex";
        const messageElement = loadingOverlay.querySelector("p");
        if (messageElement) {
            messageElement.textContent = message;
        }
    }
}

function hideLoading() {
    if (loadingOverlay) {
        loadingOverlay.style.display = "none";
    }
}

// Show pricing messages
function showPricingMessage(message, type) {
    const messageDiv = document.getElementById('pricingMessage');
    if (!messageDiv) {
        console.warn("Pricing message element not found");
        return;
    }
    
    messageDiv.textContent = message;
    messageDiv.style.display = 'block';
    
    if (type === 'success') {
        messageDiv.style.background = '#d4edda';
        messageDiv.style.color = '#155724';
        messageDiv.style.border = '1px solid #c3e6cb';
    } else {
        messageDiv.style.background = '#f8d7da';
        messageDiv.style.color = '#721c24';
        messageDiv.style.border = '1px solid #f5c6cb';
    }
    
    setTimeout(() => {
        messageDiv.style.display = 'none';
    }, 3000);
}

// Validate price input in real-time
function validatePriceInput(input, profession) {
    const limits = SERVICE_PRICING_LIMITS[profession];
    const price = parseInt(input.value);
    
    if (isNaN(price)) {
        input.style.borderColor = '#dc3545';
        showPricingMessage(`Please enter a valid number`, 'error');
    } else if (price < limits.min) {
        input.style.borderColor = '#ffc107';
        showPricingMessage(`Minimum price is ₹${limits.min}`, 'error');
    } else if (price > limits.max) {
        input.style.borderColor = '#dc3545';
        showPricingMessage(`Maximum price is ₹${limits.max}`, 'error');
    } else {
        input.style.borderColor = '#28a745';
        showPricingMessage(`Price set: ₹${price}`, 'success');
    }
}

// Load pricing data when profile loads
const loadPricingData = async (userData) => {
    if (userData.profession && SERVICE_PRICING_LIMITS[userData.profession]) {
        const priceField = document.getElementById(userData.profession.toLowerCase() + 'PriceField');
        const priceInput = document.getElementById(userData.profession.toLowerCase() + 'Price');
        
        if (priceField && priceInput) {
            priceField.style.display = 'block';
            priceInput.value = userData.servicePrice || SERVICE_PRICING_LIMITS[userData.profession].default;
        }
    }
};

// Main function to handle loading and setting initial profile data
const loadProfileData = async (user) => {
    showLoading("Loading your profile...");
    
    const defaultAvatar = "images/faceless.png";

    try {
        if (user) {
            const docRef = doc(db, "users", user.uid);
            const docSnap = await getDoc(docRef);

            if (docSnap.exists()) {
                const data = docSnap.data();
                nameField.value = data.name || "";
                emailField.value = data.email || user.email || "";
                phoneField.value = data.phone || "";
                professionSelect.value = data.profession || "";
                locationField.value = data.location || "";
                profilePreview.src = data.photoURL || defaultAvatar;

                // Load pricing data
                await loadPricingData(data);

                // Update preview if a profession is selected
                if (data.profession && professionImages[data.profession]) {
                    profilePreview.src = professionImages[data.profession];
                }
                
                console.log("✅ PARTNER: Profile data loaded successfully");
            } else {
                // For a new user, pre-fill email if available
                emailField.value = user.email || "";
                profilePreview.src = defaultAvatar;
                console.log("ℹ️ PARTNER: No profile found. Please complete your details.");
            }
        } else {
            window.location.href = "login.html";
        }
    } catch (error) {
        console.error("❌ PARTNER: Error loading profile:", error);
        alert("Error loading profile data. Please refresh the page.");
    } finally {
        hideLoading();
    }
};

// Load user data on authentication state change
onAuthStateChanged(auth, loadProfileData);

// --- Event Listeners ---

// Change image and show/hide pricing based on selected profession
professionSelect.addEventListener("change", () => {
    const selected = professionSelect.value;
    const defaultAvatar = "images/faceless.png";

    // Hide all price fields first
    document.querySelectorAll('.price-field').forEach(field => {
        field.style.display = 'none';
    });

    // Show price field for selected profession
    if (selected) {
        const priceField = document.getElementById(selected.toLowerCase() + 'PriceField');
        if (priceField) {
            priceField.style.display = 'block';
            
            // Set default price if not already set
            const priceInput = document.getElementById(selected.toLowerCase() + 'Price');
            if (priceInput && !priceInput.value) {
                priceInput.value = SERVICE_PRICING_LIMITS[selected].default;
            }
        }
    }

    // Update profile image
    if (selected && professionImages[selected]) {
        profilePreview.src = professionImages[selected];
    } else {
        profilePreview.src = defaultAvatar;
    }
});

// Save profile changes
profileForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    const user = auth.currentUser;
    if (!user) {
        alert("Not logged in!");
        return;
    }

    showLoading("Saving your profile...");

    // Validate pricing if profession is selected
    const selectedProfession = professionSelect.value;
    if (selectedProfession && SERVICE_PRICING_LIMITS[selectedProfession]) {
        const priceInput = document.getElementById(selectedProfession.toLowerCase() + 'Price');
        if (priceInput) {
            const price = parseInt(priceInput.value);
            const limits = SERVICE_PRICING_LIMITS[selectedProfession];
            
            if (isNaN(price) || price < limits.min || price > limits.max) {
                showPricingMessage(`Please set a valid price between ₹${limits.min} and ₹${limits.max}`, 'error');
                hideLoading();
                return;
            }
        }
    }

    try {
        const docRef = doc(db, "users", user.uid);
        const defaultAvatar = "images/faceless.png";

        const dataToSave = {
            name: nameField.value.trim(),
            email: emailField.value.trim(),
            phone: phoneField.value.trim(),
            profession: selectedProfession,
            location: locationField.value.trim(),
            photoURL: professionImages[selectedProfession] || defaultAvatar,
            updatedAt: new Date()
        };

        // Add pricing data if profession is selected
        if (selectedProfession && SERVICE_PRICING_LIMITS[selectedProfession]) {
            const priceInput = document.getElementById(selectedProfession.toLowerCase() + 'Price');
            if (priceInput && priceInput.value) {
                dataToSave.servicePrice = parseInt(priceInput.value);
                dataToSave.pricingLimits = SERVICE_PRICING_LIMITS[selectedProfession];
            }
        }

        // Save to Firestore
        await setDoc(docRef, dataToSave, { merge: true });

        console.log("✅ PARTNER: Profile saved successfully");
        
        // Show success message
        if (successMessage) {
            successMessage.style.display = "block";
        }
        showPricingMessage("Profile updated successfully!", 'success');
        
        // Redirect to dashboard after 2 seconds
        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 2000);

    } catch (error) {
        console.error("❌ PARTNER: Error saving profile:", error);
        alert("Error saving profile. Please try again.");
        showPricingMessage("Error saving profile. Please try again.", 'error');
    } finally {
        hideLoading();
    }
});

// Logout
if (logoutBtn) {
    logoutBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        
        if (confirm("Are you sure you want to logout?")) {
            showLoading("Logging out...");
            try {
                await signOut(auth);
                window.location.href = "login.html";
            } catch (error) {
                console.error("Logout error:", error);
                hideLoading();
            }
        }
    });
}

// Menu toggle function
window.toggleMenu = function() {
    const menuDropdown = document.getElementById("menuDropdown");
    if (menuDropdown) {
        menuDropdown.classList.toggle("show");
    }
};

// Close menu when clicking outside
window.onclick = function (event) {
    if (!event.target.matches('.menu-dots')) {
        const dropdowns = document.getElementsByClassName("menu-content");
        for (let i = 0; i < dropdowns.length; i++) {
            const openDropdown = dropdowns[i];
            if (openDropdown.classList.contains('show')) {
                openDropdown.classList.remove('show');
            }
        }
    }
};

// Add input validation for pricing fields when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Add event listeners to all price inputs
    Object.keys(SERVICE_PRICING_LIMITS).forEach(profession => {
        const priceInput = document.getElementById(profession.toLowerCase() + 'Price');
        if (priceInput) {
            priceInput.addEventListener('input', function() {
                validatePriceInput(this, profession);
            });
        }
    });
});

console.log("✅ PARTNER: profile.js initialization complete");