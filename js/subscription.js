// ✅ PARTNER SIDE: subscription.js — STABLE & ERROR-HANDLED VERSION
import { auth, db } from "/firebase.js";
import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
    doc, getDoc, setDoc, collection, addDoc, updateDoc, Timestamp, arrayUnion
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

console.log("✅ PARTNER: subscription.js loaded successfully");



// ⚙️ Replace this with your real Razorpay key (use test key for development)
const RAZORPAY_KEY = "rzp_test_RdJGY1gy5gdKXp";

let currentPartnerId = null;
let selectedPlan = null;
let selectedPaymentMethod = null;
let selectedAmount = 0;

// 🧾 Subscription plan configurations
const PLANS = {
    daily: { name: "Daily Pass", price: 49, duration: 1 },
    weekly: { name: "Weekly Pro", price: 299, duration: 7 },
    monthly: { name: "Monthly Elite", price: 999, duration: 30 },
};

// 🖱️ PLAN SELECTION HANDLER
window.selectPlan = function (planType, amount, event) {
    try {
        selectedPlan = planType;
        selectedAmount = amount;

        document.querySelectorAll(".plan-card").forEach(card => card.classList.remove("selected"));
        const clickedCard = event.target.closest(".plan-card");
        if (clickedCard) clickedCard.classList.add("selected");

        updatePaymentButton();
        console.log(`📋 Selected plan: ${planType}, ₹${amount}`);
    } catch (err) {
        console.error("❌ Error selecting plan:", err);
    }
};

// 💳 PAYMENT METHOD SELECTION HANDLER
window.selectPayment = function (method, event) {
    try {
        selectedPaymentMethod = method;

        document.querySelectorAll(".payment-option").forEach(opt => opt.classList.remove("selected"));
        const clickedOption = event.target.closest(".payment-option");
        if (clickedOption) clickedOption.classList.add("selected");

        updatePaymentButton();
        console.log(`💳 Selected payment method: ${method}`);
    } catch (err) {
        console.error("❌ Error selecting payment method:", err);
    }
};

// 👤 CHECK AUTHENTICATION STATE
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentPartnerId = user.uid;
        console.log("🔑 Logged in partner:", currentPartnerId);
        //showTestBanner();
        setupPaymentButton();
        loadSubscriptionStatus();
    } else {
        console.warn("⚠️ No user found, redirecting to login");
        window.location.href = "login.html";
    }
});

// 🔘 SETUP PAY BUTTON
function setupPaymentButton() {
    const btn = document.getElementById("payButton");
    if (btn) btn.addEventListener("click", initiatePayment);
    else console.error("❌ Pay button not found in DOM");
}

// // 🧪 SHOW TEST MODE BANNER
// function showTestBanner() {
//   if (document.querySelector(".test-banner")) return;
//   const banner = document.createElement("div");
//   banner.className = "test-banner";
//   banner.style.cssText = `
//     background: #ffeb3b; color: #333; padding: 12px; text-align: center;
//     font-weight: bold; border-bottom: 2px solid #ffc107; position: sticky;
//     top: 0; z-index: 1000; font-size: 14px;
//   `;
//   banner.innerHTML = '🧪 TEST MODE - Use Card: <b>4111 1111 1111 1111</b> | Expiry: Future | CVV: Any';
//   document.body.prepend(banner);
// }

// 🚀 INITIATE PAYMENT
async function initiatePayment() {
    if (!selectedPlan || !selectedPaymentMethod) {
        alert("❌ Please select both a plan and payment method first.");
        return;
    }

    const confirmPay = confirm(
        `Confirm payment for ${PLANS[selectedPlan].name} - ₹${selectedAmount}?`
    );


    const payButton = document.getElementById("payButton");
    payButton.disabled = true;
    payButton.textContent = "Opening Razorpay...";

    try {
        // In production: fetch order_id securely from backend
        const orderId = "order_" + Date.now();

        const options = {
            key: RAZORPAY_KEY,
            amount: selectedAmount * 100,
            currency: "INR",
            name: "HelpHive Partner",
            description: `${PLANS[selectedPlan].name} Subscription`,
            //order_id: orderId,
            handler: async (response) => await handlePaymentSuccess(response),
            prefill: {
                name: await getPartnerName(),
                email: await getPartnerEmail(),
                contact: (await getPartnerPhone()) || "9999999999",
            },
            theme: { color: "#ff9100" },
            modal: { ondismiss: resetPaymentButton },
        };

        if (typeof Razorpay === "undefined") {
            throw new Error("Razorpay script not loaded. Add checkout.js in your HTML.");
        }

        const rzp = new Razorpay(options);

        rzp.on("payment.failed", (res) => {
            console.error("❌ Payment failed:", res.error);
            alert(`Payment failed: ${res.error.description}`);
            resetPaymentButton();
        });

        console.log("🪄 Opening Razorpay checkout...");
        rzp.open();
    } catch (err) {
        console.error("❌ Payment initiation error:", err);
        alert("Payment failed to start: " + err.message);
        resetPaymentButton();
    }
}

// 💰 HANDLE SUCCESSFUL PAYMENT
async function handlePaymentSuccess(response) {
    console.log("✅ Payment success response:", response);
    const now = new Date();
    const expiryDate = new Date(now);
    expiryDate.setDate(now.getDate() + PLANS[selectedPlan].duration);

    try {
        // 1️⃣ Save subscription
        const subscriptionData = {
            partnerId: currentPartnerId,
            planType: selectedPlan,
            planName: PLANS[selectedPlan].name,
            amount: selectedAmount,
            purchaseDate: Timestamp.fromDate(now),
            expiryDate: Timestamp.fromDate(expiryDate),
            status: "active",
            paymentId: response.razorpay_payment_id,
            orderId: response.razorpay_order_id,
            paymentMethod: selectedPaymentMethod,
        };

        await setDoc(doc(db, "subscriptions", currentPartnerId), subscriptionData);

        // 2️⃣ Save payment record
        await addDoc(collection(db, "payments"), {
            partnerId: currentPartnerId,
            subscriptionId: "SUB" + Date.now(),
            amount: selectedAmount,
            planType: selectedPlan,
            paymentMethod: selectedPaymentMethod,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpayOrderId: response.razorpay_order_id,
            status: "completed",
            timestamp: Timestamp.fromDate(now),
        });

        // 3️⃣ Update user profile + log transaction
        await updateDoc(doc(db, "users", currentPartnerId), {
            hasActiveSubscription: true,
            subscriptionType: selectedPlan,
            subscriptionExpiry: Timestamp.fromDate(expiryDate),
            lastSubscriptionUpdate: Timestamp.fromDate(now),
            lastTransaction: Timestamp.fromDate(now),
            transactionLog: arrayUnion({
                plan: selectedPlan,
                amount: selectedAmount,
                date: Timestamp.fromDate(now),
                paymentId: response.razorpay_payment_id,
            }),
        });

        showSuccessMessage();
        console.log("🎉 Subscription activated successfully!");

        setTimeout(() => (window.location.href = "dashboard.html"), 3000);
    } catch (err) {
        console.error("❌ Error saving subscription:", err);
        alert("Payment was successful, but we couldn’t save your subscription. Contact support.");
        resetPaymentButton();
    }
}

// ✅ SUCCESS MESSAGE DISPLAY
function showSuccessMessage() {
    const container = document.querySelector(".payment-methods");
    if (!container) return;

    container.innerHTML = `
    <div style="text-align:center;padding:2rem;background:#d4edda;border-radius:10px;
      color:#155724;border:2px solid #c3e6cb;">
      <h3>🎉 Payment Successful!</h3>
      <p>You are now subscribed to <strong>${PLANS[selectedPlan].name}</strong>.</p>
      <p>Amount: <strong>₹${selectedAmount}</strong></p>
      <p>Method: <strong>${selectedPaymentMethod.toUpperCase()}</strong></p>
      <p style="font-style:italic;margin-top:1rem;">Redirecting to dashboard...</p>
    </div>`;
}

// 💡 UI HELPERS
function updatePaymentButton() {
    const btn = document.getElementById("payButton");
    const amtLabel = document.getElementById("paymentAmount");
    if (!btn) return;

    if (selectedPlan && selectedPaymentMethod) {
        btn.style.display = "block";
        if (amtLabel) amtLabel.textContent = selectedAmount;
        btn.textContent = `Proceed to Pay ₹${selectedAmount}`;
        btn.disabled = false;
    } else {
        btn.style.display = "none";
    }
}

function resetPaymentButton() {
    const btn = document.getElementById("payButton");
    if (btn) {
        btn.textContent = `Proceed to Pay ₹${selectedAmount}`;
        btn.disabled = false;
    }
}

// 🧠 FIRESTORE UTILITIES
async function getPartnerName() {
    try {
        const docSnap = await getDoc(doc(db, "users", currentPartnerId));
        return docSnap.exists() ? docSnap.data().name || "Partner" : "Partner";
    } catch {
        return "Partner";
    }
}

async function getPartnerEmail() {
    return auth.currentUser?.email || "test@example.com";
}

async function getPartnerPhone() {
    try {
        const docSnap = await getDoc(doc(db, "users", currentPartnerId));
        return docSnap.exists() ? docSnap.data().phone || "" : "";
    } catch {
        return "";
    }
}

// 🔍 LOAD CURRENT SUBSCRIPTION
async function loadSubscriptionStatus() {
    const statusDiv = document.getElementById("currentPlanStatus");
    if (!statusDiv) return;

    try {
        const docSnap = await getDoc(doc(db, "subscriptions", currentPartnerId));

        if (!docSnap.exists()) {
            statusDiv.innerHTML = `
        <div style="background:#fff3cd;padding:1.5rem;border-radius:10px;border-left:4px solid #ffc107;">
          <h3>📋 No Active Subscription</h3>
          <p>You need an active plan to receive bookings.</p>
        </div>`;
            return;
        }

        const data = docSnap.data();
        const expiryDate = data.expiryDate?.toDate();
        const now = new Date();

        if (expiryDate && expiryDate > now) {
            const daysLeft = Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24));
            statusDiv.innerHTML = `
        <div style="background:#d4edda;padding:1.5rem;border-radius:10px;border-left:4px solid #28a745;">
          <h3>✅ Active Plan: ${data.planName}</h3>
          <p>Expires: ${expiryDate.toLocaleDateString()} (${daysLeft} days left)</p>
          <p>Amount Paid: ₹${data.amount}</p>
        </div>`;
        } else {
            statusDiv.innerHTML = `
        <div style="background:#f8d7da;padding:1.5rem;border-radius:10px;border-left:4px solid #dc3545;">
          <h3>❌ Subscription Expired</h3>
          <p>Your ${data.planName} plan has expired.</p>
        </div>`;
        }
    } catch (err) {
        console.error("❌ Error loading subscription:", err);
        statusDiv.innerHTML = `
      <div style="background:#f8d7da;padding:1.5rem;border-radius:10px;">
        <p>Error loading subscription. Please refresh.</p>
      </div>`;
    }
}

// 🍔 MENU FUNCTIONALITY
window.toggleMenu = function () {
    const menu = document.getElementById("menuDropdown");
    if (menu) menu.classList.toggle("show");
};

window.onclick = function (e) {
    if (!e.target.matches(".menu-dots")) {
        document.querySelectorAll(".menu-content.show").forEach(el => el.classList.remove("show"));
    }
};

console.log("🎯 subscription.js initialized cleanly");
