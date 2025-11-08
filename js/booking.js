// PARTNER SIDE: js/partner-bookings.js - ENHANCED DEBUG VERSION
import { auth, db } from "../firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, where, onSnapshot, updateDoc, doc, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

console.log("✅ PARTNER: partner-bookings.js loaded");

const bookingsList = document.getElementById('bookingsList');
const filterButtons = document.querySelectorAll('.filter-btn');
let currentPartnerId = null;
let currentFilter = 'all';

// Check authentication and load bookings
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentPartnerId = user.uid;
        console.log("🔑 PARTNER: Partner logged in");
        console.log("   - Partner ID:", currentPartnerId);
        console.log("   - Partner Email:", user.email);
        setupRealTimeListener();
        setupFilterButtons();
    } else {
        console.log("❌ PARTNER: Partner not logged in");
    }
});

// Real-time listener for bookings
function setupRealTimeListener() {
    console.log("📡 PARTNER: Setting up real-time listener for bookings...");
    
    const q = query(collection(db, "bookings"));
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
        console.log("🔄 PARTNER: Received bookings snapshot");
        console.log("   - Total bookings in database:", snapshot.size);
        
        // Get partner data from Firestore
        console.log("👤 PARTNER: Fetching partner data from 'users' collection...");
        const partnerQuery = query(collection(db, "users"), where("__name__", "==", currentPartnerId));
        const partnerDoc = await getDocs(partnerQuery);
        
        if (partnerDoc.empty) {
            console.log("❌ PARTNER: CRITICAL - No partner data found in 'users' collection for ID:", currentPartnerId);
            console.log("   - This means partner was not properly registered");
            return;
        }
        
        const partnerData = partnerDoc.docs[0].data();
        console.log("✅ PARTNER: Partner data found:");
        console.log("   - Name:", partnerData.name);
        console.log("   - Profession:", partnerData.profession);
        console.log("   - Email:", partnerData.email);
        
        const bookings = [];
        let totalBookingsChecked = 0;
        let matchedByWorkerId = 0;
        let matchedByName = 0;
        
        snapshot.forEach((doc) => {
            totalBookingsChecked++;
            const booking = { id: doc.id, ...doc.data() };
            
            console.log(`\n📋 PARTNER: Checking booking ${totalBookingsChecked}:`);
            console.log("   - Booking ID:", booking.bookingId);
            console.log("   - Client:", booking.clientName);
            console.log("   - Worker in booking:", booking.workerName);
            console.log("   - Worker ID in booking:", booking.workerId);
            console.log("   - Service:", booking.workerProfession);
            
            let isMatch = false;
            let matchReason = "";
            
            // Match by workerId (preferred method)
            if (booking.workerId === currentPartnerId) {
                isMatch = true;
                matchedByWorkerId++;
                matchReason = "workerId match";
                console.log("   ✅ MATCH: workerId matches partner ID");
            } 
            // Match by name + profession (fallback method)
            else if (booking.workerName === partnerData.name && booking.workerProfession === partnerData.profession) {
                isMatch = true;
                matchedByName++;
                matchReason = "name+profession match";
                console.log("   ✅ MATCH: name and profession match");
            } else {
                console.log("   ❌ NO MATCH: Booking doesn't belong to this partner");
                console.log("      - workerId comparison:", booking.workerId, "vs", currentPartnerId);
                console.log("      - name comparison:", booking.workerName, "vs", partnerData.name);
                console.log("      - profession comparison:", booking.workerProfession, "vs", partnerData.profession);
            }
            
            if (isMatch) {
                booking.matchReason = matchReason;
                bookings.push(booking);
                console.log("   🎯 ADDED to partner's bookings");
            }
        });
        
        console.log(`\n📊 PARTNER: MATCHING SUMMARY:`);
        console.log("   - Total bookings checked:", totalBookingsChecked);
        console.log("   - Matched by workerId:", matchedByWorkerId);
        console.log("   - Matched by name:", matchedByName);
        console.log("   - Total matched bookings:", bookings.length);
        console.log("   - Final bookings array:", bookings);
        
        if (bookings.length === 0) {
            console.log("❌ PARTNER: PROBLEM IDENTIFIED - No bookings matched this partner");
            console.log("   - Possible causes:");
            console.log("     1. Client bookings are not including workerId");
            console.log("     2. Partner name/profession doesn't match booking data");
            console.log("     3. No bookings have been made for this partner yet");
        }
        
        displayBookings(bookings);
        updateBookingStats(bookings);
        
    }, (error) => {
        console.error("💥 PARTNER: Error listening to bookings:", error);
    });
}

// Display bookings in the UI
function displayBookings(bookings) {
    if (!bookingsList) {
        console.error("❌ PARTNER: bookingsList element not found!");
        return;
    }
    
    const filteredBookings = filterBookings(bookings);
    
    console.log("🎨 PARTNER: Displaying bookings in UI");
    console.log("   - Filter:", currentFilter);
    console.log("   - Bookings to display:", filteredBookings.length);
    
    if (filteredBookings.length === 0) {
        bookingsList.innerHTML = `
            <div class="no-bookings">
                <h4>No bookings found</h4>
                <p>You don't have any ${currentFilter === 'all' ? '' : currentFilter} bookings yet.</p>
                <p style="color: #666; font-size: 14px; margin-top: 10px;">
                    💡 Debug: Check browser console for matching details
                </p>
            </div>
        `;
        return;
    }
    
    bookingsList.innerHTML = filteredBookings.map(booking => `
        <div class="booking-card" data-booking-id="${booking.id}">
            <div class="booking-header">
                <span class="booking-id">Booking #${booking.bookingId}</span>
                <span class="booking-status status-${booking.status}">${booking.status.toUpperCase()}</span>
            </div>
            
            <div class="booking-details">
                <p><strong>Client:</strong> ${booking.clientName}</p>
                <p><strong>Phone:</strong> ${booking.clientPhone}</p>
                <p><strong>Email:</strong> ${booking.clientEmail}</p>
                <p><strong>Service:</strong> ${booking.workerProfession}</p>
                <p><strong>Date:</strong> ${formatDate(booking.serviceDate)} at ${booking.serviceTime}</p>
                <p><strong>Address:</strong> ${booking.serviceAddress}</p>
                <p><strong>Work Description:</strong> ${booking.problemDescription}</p>
                <p><strong>Booked on:</strong> ${formatDate(booking.createdAt?.toDate())}</p>
                ${booking.matchReason ? `<p style="color: #666; font-size: 12px;"><strong>Matched by:</strong> ${booking.matchReason}</p>` : ''}
            </div>
            
            <div class="booking-actions">
                ${booking.status === 'pending' ? `
                    <button class="btn-accept" onclick="updateBookingStatus('${booking.id}', 'accepted')">
                        ✅ Accept Booking
                    </button>
                    <button class="btn-decline" onclick="updateBookingStatus('${booking.id}', 'cancelled')">
                        ❌ Decline
                    </button>
                ` : ''}
                
                ${booking.status === 'accepted' ? `
                    <button class="btn-complete" onclick="updateBookingStatus('${booking.id}', 'completed')">
                        ✅ Mark Completed
                    </button>
                ` : ''}
                
                ${booking.status === 'completed' ? `
                    <span style="color: green; font-weight: bold;">✅ Completed</span>
                ` : ''}
                
                ${booking.status === 'cancelled' ? `
                    <span style="color: red; font-weight: bold;">❌ Cancelled</span>
                ` : ''}
            </div>
        </div>
    `).join('');
    
    console.log("✅ PARTNER: Bookings displayed successfully");
}

// Update booking stats in the dashboard
function updateBookingStats(bookings) {
    const activeJobs = bookings.filter(b => b.status === 'accepted').length;
    const completedJobs = bookings.filter(b => b.status === 'completed').length;
    const pendingJobs = bookings.filter(b => b.status === 'pending').length;
    
    // Update the stats cards
    const activeJobsElement = document.getElementById('activeJobs');
    const completedJobsElement = document.getElementById('completedJobs');
    
    if (activeJobsElement) activeJobsElement.textContent = activeJobs;
    if (completedJobsElement) completedJobsElement.textContent = completedJobs;
    
    console.log("📈 PARTNER: Stats updated");
    console.log("   - Active jobs:", activeJobs);
    console.log("   - Completed jobs:", completedJobs);
    console.log("   - Pending jobs:", pendingJobs);
}

// Filter bookings by status
function filterBookings(bookings) {
    if (currentFilter === 'all') {
        return bookings;
    }
    return bookings.filter(booking => booking.status === currentFilter);
}

// Update booking status
window.updateBookingStatus = async function(bookingId, newStatus) {
    if (!confirm(`Are you sure you want to ${newStatus} this booking?`)) {
        return;
    }

    try {
        const bookingRef = doc(db, "bookings", bookingId);
        await updateDoc(bookingRef, {
            status: newStatus,
            updatedAt: new Date()
        });
        
        console.log(`✅ PARTNER: Booking ${bookingId} status updated to ${newStatus}`);
        
        alert(`Booking ${newStatus} successfully!`);
        
    } catch (error) {
        console.error("❌ PARTNER: Error updating booking status:", error);
        alert("Error updating booking. Please try again.");
    }
}

// Setup filter buttons
function setupFilterButtons() {
    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            // Update active button
            filterButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            
            // Update current filter
            currentFilter = button.dataset.status;
            
            console.log(`🔍 PARTNER: Filter changed to: ${currentFilter}`);
            
            // Trigger re-filtering by re-running the display
            setupRealTimeListener();
        });
    });
}

// Format date
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    
    try {
        const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
        return date.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch (error) {
        return 'Invalid Date';
    }
}

console.log("✅ PARTNER: partner-bookings.js initialization complete");

// Add this function to partner-bookings.js
async function completeBookingWithPayment(bookingId, bookingAmount = 500) {
    try {
        // Get partner's subscription to calculate commission
        const subscriptionDoc = await getDoc(doc(db, "subscriptions", currentPartnerId));
        let commissionRate = 0.15; // Default 15%
        let earningsRate = 0.85; // Default 85%

        if (subscriptionDoc.exists()) {
            const subscriptionData = subscriptionDoc.data();
            commissionRate = subscriptionData.commissionRate;
            earningsRate = subscriptionData.earningsRate;
        }

        const platformCommission = bookingAmount * commissionRate;
        const partnerEarnings = bookingAmount * earningsRate;

        // Update booking with payment details
        await updateDoc(doc(db, "bookings", bookingId), {
            status: 'completed',
            completedAt: new Date(),
            bookingAmount: bookingAmount,
            platformCommission: platformCommission,
            partnerEarnings: partnerEarnings,
            commissionRate: commissionRate
        });

        console.log(`💰 Payment processed - Partner earns: ₹${partnerEarnings}, Platform commission: ₹${platformCommission}`);
        
    } catch (error) {
        console.error("Error completing booking with payment:", error);
    }
}