// PMC GUARDIAN CONTROL CENTER
// Dashboard interface interactions

const sidebar = document.getElementById('sidebar');

// Mobile sidebar toggle
function toggleSidebar() {
if (sidebar) {
sidebar.classList.toggle('open');
}
}

// Navigation active-state handling
const navigationLinks = document.querySelectorAll('.nav-link');

navigationLinks.forEach(link => {
link.addEventListener('click', () => {
navigationLinks.forEach(item => {
item.classList.remove('active');
});

    link.classList.add('active');

    // Close sidebar after selection on mobile
    if (window.innerWidth <= 750 && sidebar) {
        sidebar.classList.remove('open');
    }
});

});

// Close sidebar when clicking outside it
document.addEventListener('click', event => {
if (
window.innerWidth <= 750 &&
sidebar &&
sidebar.classList.contains('open') &&
!sidebar.contains(event.target) &&
!event.target.closest('.menu-button')
) {
sidebar.classList.remove('open');
}
});

// Preview mode notice
console.log('================================');
console.log('PMC GUARDIAN CONTROL CENTER');
console.log('Dashboard interface initialized.');
console.log('Mode: PREVIEW');
console.log('Live bot API: NOT CONNECTED');
console.log('================================');
