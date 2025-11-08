// PARTNER SIDE: js/cash-payment.js - Cash payment tracking system
import { auth, db } from "../firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, setDoc, collection, addDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

console.log("✅ PARTNER: cash-payment.js loaded");

let currentPartnerId = null;
let selectedPlan = null;
let selectedAmount = 0;

// Plan configurations
const PLANS = {
    daily: {
        name: "Daily Pass",
        price: 49,
        duration: 1,
        commissionRate: 0.15,
        earningsRate: 0.85
    },
    weekly: {
        name: "Weekly Pro", 
        price: 299,
        duration: 7,
        commissionRate: 0.10,
        earningsRate: 0.90
    },
    monthly: {
        name: "Monthly Elite",
        price: 999,
        duration: 30,
        commissionRate: 0.05,
        earningsRate: 0.95
    }
};

// Executive details (you can rotate these)
const EXECUTIVES = [
    { name: "Raj Sharma", phone: "+91 98765 43210", area: "Central Pune" },
    { name: "Priya Patel", phone: "+91 98765 43211", area: "West Pune" },
    { name: "Amit Kumar", phone: "+91 98765 43212", area: "East Pune" },
    { name: "Sneha Desai", phone: "+91 98765 43213", area: "North Pune" }
];

// Global function for plan selection
window.selectPlan = function(planType, amount) {
    selectedPlan = planType;
    selectedAmount = amount;
    
    // Update UI
    document.querySelectorAll('.plan-card').forEach(card => {
        card.classList.remove('selected');
    });
    event.currentTarget.classList.add('selected');
    
    showPaymentSection();
    console.log(`✅ Plan selected: ${PLANS[planType].name} - ₹${amount}`);
};

// Check authentication
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentPartnerId = user.uid;
        console.log("🔑 PARTNER: User logged in - ID:", currentPartnerId);
        loadSubscriptionStatus();
        setupPaymentButton();
    } else {
        console.log("❌ PARTNER: User not logged in");
        window.location.href = "login.html";
    }
});

// Load current subscription status
async function loadSubscriptionStatus() {
    try {
        const subscriptionDoc = await getDoc(doc(db, "subscriptions", currentPartnerId));
        const currentPlanStatus = document.getElementById('currentPlanStatus');

        if (subscriptionDoc.exists()) {
            const subscriptionData = subscriptionDoc.data();
            const now = new Date();
            const expiryDate = subscriptionData.expiryDate?.toDate();
            
            if (expiryDate && expiryDate > now) {
                const daysLeft = Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24));
                currentPlanStatus.innerHTML = `
                    <div style="background: #d4edda; padding: 1rem; border-radius: 8px;">
                        <h4 style="color: #155724; margin: 0 0 0.5rem 0;">✅ Active Plan: ${subscriptionData.planName}</h4>
                        <p style="margin: 0.2rem 0;"><strong>Expires:</strong> ${expiryDate.toLocaleDateString()} (${daysLeft} days left)</p>
                        <p style="margin: 0.2rem 0;"><strong>Your Earnings:</strong> ${(subscriptionData.earningsRate * 100).toFixed(0)}% of booking amount</p>
                        <p style="margin: 0.2rem 0; color: green;"><strong>Status:</strong> ACTIVE</p>
                    </div>
                `;
            } else {
                currentPlanStatus.innerHTML = `
                    <div style="background: #f8d7da; padding: 1rem; border-radius: 8px;">
                        <h4 style="color: #721c24; margin: 0 0 0.5rem 0;">❌ Subscription Expired</h4>
                        <p style="margin: 0.2rem 0;">Your ${subscriptionData.planName} plan has expired.</p>
                        <p style="margin: 0.2rem 0; color: red;"><strong>Status:</strong> INACTIVE - Please renew</p>
                    </div>
                `;
            }
        } else {
            currentPlanStatus.innerHTML = `
                <div style="background: #fff3cd; padding: 1rem; border-radius: 8px;">
                    <h4 style="color: #856404; margin: 0 0 0.5rem 0;">❌ No Active Subscription</h4>
                    <p style="margin: 0.2rem 0;">You need an active subscription to receive bookings.</p>
                    <p style="margin: 0.2rem 0; color: red;"><strong>Status:</strong> INACTIVE</p>
                </div>
            `;
        }
    } catch (error) {
        console.error("❌ PARTNER: Error loading subscription:", error);
        document.getElementById('currentPlanStatus').innerHTML = `
            <p style="color: red;">Error loading subscription status.</p>
        `;
    }
}

// Show payment section when plan is selected
function showPaymentSection() {
    const paymentSection = document.getElementById('paymentSection');
    const selectedPlanName = document.getElementById('selectedPlanName');
    const selectedPlanAmount = document.getElementById('selectedPlanAmount');
    const earningsPercentage = document.getElementById('earningsPercentage');
    const platformFee = document.getElementById('platformFee');
    
    if (selectedPlan) {
        paymentSection.style.display = 'block';
        selectedPlanName.textContent = PLANS[selectedPlan].name;
        selectedPlanAmount.textContent = selectedAmount;
        earningsPercentage.textContent = (PLANS[selectedPlan].earningsRate * 100).toFixed(0);
        platformFee.textContent = (PLANS[selectedPlan].commissionRate * 100).toFixed(0);
        
        // Assign random executive
        assignExecutive();
        
        // Scroll to payment section
        paymentSection.scrollIntoView({ behavior: 'smooth' });
    }
}

// Assign a random executive
function assignExecutive() {
    const randomExecutive = EXECUTIVES[Math.floor(Math.random() * EXECUTIVES.length)];
    document.getElementById('executiveName').textContent = randomExecutive.name;
    document.getElementById('executivePhone').textContent = randomExecutive.phone;
}

// Setup payment button
function setupPaymentButton() {
    const requestButton = document.getElementById('requestCashPayment');
    if (requestButton) {
        requestButton.addEventListener('click', requestCashPayment);
    }
}

// Request cash payment
async function requestCashPayment() {
    if (!selectedPlan) {
        alert('Please select a plan first');
        return;
    }

    try {
        const requestButton = document.getElementById('requestCashPayment');
        requestButton.textContent = 'Submitting Request...';
        requestButton.disabled = true;

        // Create payment request record
        const paymentRequestData = {
            partnerId: currentPartnerId,
            partnerName: await getPartnerName(),
            partnerPhone: await getPartnerPhone(),
            partnerLocation: await getPartnerLocation(),
            planType: selectedPlan,
            planName: PLANS[selectedPlan].name,
            amount: selectedAmount,
            executiveName: document.getElementById('executiveName').textContent,
            executivePhone: document.getElementById('executivePhone').textContent,
            status: 'pending',
            requestDate: new Date(),
            requestId: 'CASH' + Date.now() + Math.random().toString(36).substr(2, 5).toUpperCase()
        };

        // Save to Firestore
        await addDoc(collection(db, "cashPaymentRequests"), paymentRequestData);

        console.log("✅ PARTNER: Cash payment request submitted");

        // Show success message
        showSuccessMessage();
        
        // Send confirmation (you can integrate SMS API here)
        await sendConfirmationSMS(paymentRequestData);

    } catch (error) {
        console.error("❌ PARTNER: Cash payment request error:", error);
        alert('Failed to submit payment request. Please try again.');
        resetPaymentButton();
    }
}

// Show success message
function showSuccessMessage() {
    const successMessage = document.getElementById('successMessage');
    const requestButton = document.getElementById('requestCashPayment');
    
    successMessage.style.display = 'block';
    requestButton.style.display = 'none';
    
    // Update executive contact info style
    const contactInfo = document.querySelector('.contact-info');
    contactInfo.style.background = '#d4edda';
    contactInfo.style.border = '2px solid #28a745';
}

// Reset payment button
function resetPaymentButton() {
    const requestButton = document.getElementById('requestCashPayment');
    requestButton.textContent = 'Request Cash Payment';
    requestButton.disabled = false;
}

// Get partner details
async function getPartnerName() {
    try {
        const userDoc = await getDoc(doc(db, "users", currentPartnerId));
        return userDoc.exists() ? userDoc.data().name : 'Unknown';
    } catch (error) {
        return 'Unknown';
    }
}

async function getPartnerPhone() {
    try {
        const userDoc = await getDoc(doc(db, "users", currentPartnerId));
        return userDoc.exists() ? userDoc.data().phone : 'Not provided';
    } catch (error) {
        return 'Not provided';
    }
}

async function getPartnerLocation() {
    try {
        const userDoc = await getDoc(doc(db, "users", currentPartnerId));
        return userDoc.exists() ? userDoc.data().location : 'Not provided';
    } catch (error) {
        return 'Not provided';
    }
}

// Send confirmation (mock function - integrate with SMS service)
async function sendConfirmationSMS(paymentRequest) {
    // In production, integrate with SMS service like:
    // - Twilio
    // - TextLocal
    // - MSG91
    // - Fast2SMS
    
    console.log(`📱 SMS would be sent to: ${paymentRequest.partnerPhone}`);
    console.log(`💬 Message: Hello ${paymentRequest.partnerName}, your cash payment request for ${paymentRequest.planName} (₹${paymentRequest.amount}) has been received. Our executive ${paymentRequest.executiveName} (${paymentRequest.executivePhone}) will contact you soon. - HelpHive`);
    
    // Example with fetch API (uncomment and configure when ready):
    /*
    await fetch('https://your-sms-api.com/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            to: paymentRequest.partnerPhone,
            message: `Hello ${paymentRequest.partnerName}, your cash payment request for ${paymentRequest.planName} (₹${paymentRequest.amount}) has been received. Our executive ${paymentRequest.executiveName} (${paymentRequest.executivePhone}) will contact you soon. - HelpHive`,
            api_key: 'your_sms_api_key'
        })
    });
    */
}

// Menu functionality
window.toggleMenu = function() {
    document.getElementById("menuDropdown").classList.toggle("show");
};

window.onclick = function(event) {
    if (!event.target.matches('.menu-dots')) {
        const dropdowns = document.getElementsByClassName("menu-content");
        for (let dropdown of dropdowns) {
            if (dropdown.classList.contains('show')) {
                dropdown.classList.remove('show');
            }
        }
    }
};

console.log("✅ PARTNER: cash-payment.js initialization complete");