// PARTNER SIDE: js/earnings.js - Earnings calculation for subscription model
import { auth, db } from "../firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, where, onSnapshot, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

console.log("✅ PARTNER: earnings.js loaded");

let currentPartnerId = null;
let currentSubscription = null;

// DOM elements
let loadingMessage, earningsContent, loginRequired;

document.addEventListener('DOMContentLoaded', function() {
    // Initialize DOM elements
    loadingMessage = document.getElementById('loadingMessage');
    earningsContent = document.getElementById('earningsContent');
    loginRequired = document.getElementById('loginRequired');
    
    // Show loading initially
    if (loadingMessage) loadingMessage.style.display = 'block';
    if (earningsContent) earningsContent.style.display = 'none';
    if (loginRequired) loginRequired.style.display = 'none';
});

onAuthStateChanged(auth, async (user) => {
    console.log("🔐 Auth state changed in earnings:", user ? "User logged in" : "No user");
    
    if (user) {
        currentPartnerId = user.uid;
        console.log("🔑 PARTNER: Loading earnings for:", currentPartnerId);
        
        // Update UI for logged-in state
        if (loadingMessage) loadingMessage.style.display = 'block';
        if (earningsContent) earningsContent.style.display = 'none';
        if (loginRequired) loginRequired.style.display = 'none';
        
        try {
            // Load partner name
            await loadPartnerProfile(user.uid);
            // Load subscription details
            await loadSubscriptionDetails();
            // Setup real-time earnings listener
            setupEarningsListener();
        } catch (error) {
            console.error("❌ Error initializing earnings:", error);
            showError("Failed to load earnings data. Please refresh the page.");
        }
        
    } else {
        // User is not logged in
        console.log("❌ PARTNER: User not logged in");
        if (loadingMessage) loadingMessage.style.display = 'none';
        if (earningsContent) earningsContent.style.display = 'none';
        if (loginRequired) loginRequired.style.display = 'block';
    }
});

// Load partner profile data
async function loadPartnerProfile(partnerId) {
    try {
        const partnerDoc = await getDoc(doc(db, "users", partnerId));
        if (partnerDoc.exists()) {
            const partnerData = partnerDoc.data();
            const partnerNameElement = document.getElementById('partnerName');
            if (partnerNameElement) {
                partnerNameElement.textContent = `Welcome, ${partnerData.name || 'Partner'}!`;
            }
            console.log("✅ Partner profile loaded:", partnerData.name);
        }
    } catch (error) {
        console.error("Error loading partner profile:", error);
    }
}

// Load subscription details
async function loadSubscriptionDetails() {
    try {
        const subscriptionDoc = await getDoc(doc(db, "subscriptions", currentPartnerId));
        if (subscriptionDoc.exists()) {
            currentSubscription = subscriptionDoc.data();
            console.log("✅ Subscription loaded:", currentSubscription);
            
            // Update subscription status display
            updateSubscriptionDisplay();
        } else {
            console.log("❌ No active subscription found");
            updateSubscriptionDisplay();
        }
    } catch (error) {
        console.error("Error loading subscription:", error);
        updateSubscriptionDisplay();
    }
}

// Update subscription information display
function updateSubscriptionDisplay() {
    const subscriptionInfoElement = document.getElementById('subscriptionInfo');
    if (!subscriptionInfoElement) return;

    if (currentSubscription) {
        const planNames = {
            'daily': 'Daily Pass',
            'weekly': 'Weekly Pro', 
            'monthly': 'Monthly Elite'
        };
        
        const planName = planNames[currentSubscription.planType] || currentSubscription.planType;
        const expiryDate = currentSubscription.expiryDate?.toDate() || new Date();
        
        subscriptionInfoElement.innerHTML = `
            <div style="background: #e8f5e8; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #28a745;">
                <h4 style="margin: 0 0 10px 0; color: #155724;">✅ Active Subscription</h4>
                <p style="margin: 5px 0;"><strong>Plan:</strong> ${planName}</p>
                <p style="margin: 5px 0;"><strong>Expires:</strong> ${expiryDate.toLocaleDateString()}</p>
                <p style="margin: 5px 0;"><strong>Status:</strong> Active</p>
            </div>
        `;
    } else {
        subscriptionInfoElement.innerHTML = `
            <div style="background: #fff3cd; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #ffc107;">
                <h4 style="margin: 0 0 10px 0; color: #856404;">⚠️ No Active Subscription</h4>
                <p style="margin: 5px 0;">You need an active subscription to receive bookings.</p>
                <a href="subscription-plans.html" class="btn-back" style="display: inline-block; margin-top: 10px;">
                    Subscribe Now
                </a>
            </div>
        `;
    }
}

// Real-time earnings listener
function setupEarningsListener() {
    const q = query(collection(db, "bookings"), where("workerId", "==", currentPartnerId));
    
    onSnapshot(q, (snapshot) => {
        let totalEarnings = 0;
        let monthlyEarnings = 0;
        let weeklyEarnings = 0;
        let completedJobsCount = 0;
        const recentJobs = [];
        
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        snapshot.forEach((doc) => {
            const booking = doc.data();
            const bookingAmount = booking.finalPrice || booking.estimatedPrice || booking.bookingAmount || 0;
            
            if (booking.status === 'completed' && bookingAmount > 0) {
                // In subscription model, partner keeps 100% of earnings
                const partnerEarnings = bookingAmount;
                totalEarnings += partnerEarnings;
                completedJobsCount++;
                
                // Calculate monthly earnings
                const bookingDate = booking.completedAt?.toDate() || booking.createdAt?.toDate() || new Date();
                if (bookingDate.getMonth() === currentMonth && bookingDate.getFullYear() === currentYear) {
                    monthlyEarnings += partnerEarnings;
                }
                
                // Calculate weekly earnings
                if (bookingDate >= oneWeekAgo) {
                    weeklyEarnings += partnerEarnings;
                }
                
                // Add to recent jobs (max 10)
                if (recentJobs.length < 10) {
                    recentJobs.push({
                        id: doc.id,
                        date: bookingDate.toLocaleDateString(),
                        client: booking.clientName || 'Customer',
                        service: booking.workerProfession || 'Service',
                        amount: bookingAmount,
                        earnings: bookingAmount, // Full amount in subscription model
                        status: booking.status
                    });
                }
            }
        });

        updateEarningsDisplay(totalEarnings, monthlyEarnings, weeklyEarnings, completedJobsCount);
        updateRecentJobsTable(recentJobs);
        updatePartnerEarnings(totalEarnings, monthlyEarnings);
        
        // Hide loading and show content
        if (loadingMessage) loadingMessage.style.display = 'none';
        if (earningsContent) earningsContent.style.display = 'block';
    }, (error) => {
        console.error("❌ Error in earnings listener:", error);
        showError("Failed to load real-time earnings data.");
    });
}

// Update earnings display
function updateEarningsDisplay(totalEarnings, monthlyEarnings, weeklyEarnings, completedJobs) {
    const totalEarningsElement = document.getElementById('totalEarnings');
    const monthlyEarningsElement = document.getElementById('monthlyEarnings');
    const weeklyEarningsElement = document.getElementById('weeklyEarnings');
    const completedJobsElement = document.getElementById('completedJobs');
    
    if (totalEarningsElement) totalEarningsElement.textContent = `₹${Math.round(totalEarnings)}`;
    if (monthlyEarningsElement) monthlyEarningsElement.textContent = `₹${Math.round(monthlyEarnings)}`;
    if (weeklyEarningsElement) weeklyEarningsElement.textContent = `₹${Math.round(weeklyEarnings)}`;
    if (completedJobsElement) completedJobsElement.textContent = completedJobs;
    
    console.log(`💰 Earnings updated - Total: ₹${Math.round(totalEarnings)}, Monthly: ₹${Math.round(monthlyEarnings)}, Weekly: ₹${Math.round(weeklyEarnings)}, Jobs: ${completedJobs}`);
}

// Update recent jobs table
function updateRecentJobsTable(jobs) {
    const jobsTableBody = document.getElementById('jobsTableBody');
    if (!jobsTableBody) return;
    
    jobsTableBody.innerHTML = '';
    
    if (jobs.length === 0) {
        jobsTableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 2rem; color: #666;">
                    No completed jobs yet. Your earnings will appear here once you complete bookings.
                </td>
            </tr>
        `;
        return;
    }
    
    jobs.forEach(job => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${job.date}</td>
            <td>${job.client}</td>
            <td>${job.service}</td>
            <td>₹${job.amount}</td>
            <td><strong>₹${job.earnings}</strong></td>
            <td>${getStatusBadge(job.status)}</td>
        `;
        jobsTableBody.appendChild(row);
    });
}

// Helper function to create status badges
function getStatusBadge(status) {
    const statusColors = {
        'completed': '#28a745',
        'confirmed': '#17a2b8', 
        'pending': '#ffc107',
        'cancelled': '#dc3545',
        'in_progress': '#007bff'
    };
    
    const color = statusColors[status] || '#6c757d';
    return `<span style="background: ${color}; color: white; padding: 4px 8px; border-radius: 12px; font-size: 12px;">${status}</span>`;
}

// Update partner document with earnings
async function updatePartnerEarnings(totalEarnings, monthlyEarnings) {
    try {
        await updateDoc(doc(db, "users", currentPartnerId), {
            totalEarnings: Math.round(totalEarnings),
            monthlyEarnings: Math.round(monthlyEarnings),
            lastEarningsUpdate: new Date(),
            hasActiveSubscription: !!currentSubscription
        });
    } catch (error) {
        console.error("Error updating earnings:", error);
    }
}

// Show error message
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    
    if (earningsContent) {
        earningsContent.innerHTML = '';
        earningsContent.appendChild(errorDiv);
        earningsContent.style.display = 'block';
    }
    
    if (loadingMessage) loadingMessage.style.display = 'none';
}