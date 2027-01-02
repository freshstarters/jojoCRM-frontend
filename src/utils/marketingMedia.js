import businessLeaderImg from '../assets/marketing/business-leader.webp'
import businessPresenterImg from '../assets/marketing/business-presenter.webp'
import businessTeamImg from '../assets/marketing/business-team.webp'
import constructionSiteImg from '../assets/marketing/construction-site.webp'
import educationStudentImg from '../assets/marketing/education-student.webp'
import healthcareClinicianImg from '../assets/marketing/healthcare-clinician.webp'
import hospitalityChefImg from '../assets/marketing/hospitality-chef.webp'

export const MARKETING_PHOTOS = {
  businessLeader: businessLeaderImg,
  businessPresenter: businessPresenterImg,
  businessTeam: businessTeamImg,
  constructionSite: constructionSiteImg,
  educationStudent: educationStudentImg,
  healthcareClinician: healthcareClinicianImg,
  hospitalityChef: hospitalityChefImg,
}

export const HERO_PEOPLE_AVATARS = [
  {
    src: healthcareClinicianImg,
    alt: 'Healthcare clinician in a Ghana medical facility',
    label: 'Clinics',
  },
  {
    src: businessLeaderImg,
    alt: 'Ghanaian business operations leader',
    label: 'Business',
  },
  {
    src: constructionSiteImg,
    alt: 'Construction and industrial site supervisor',
    label: 'Construction',
  },
  {
    src: hospitalityChefImg,
    alt: 'Commercial kitchen chef in hospitality',
    label: 'Hospitality',
  },
]

export const PROFESSION_STORIES = [
  {
    id: 'healthcare',
    packKey: 'healthcare_wellness',
    eyebrow: 'Health Facilities',
    title: 'Clinics & Wellness Practices',
    summary:
      'Relabel Contact as Patient, book Appointments on a Day/Week agenda, log Visit follow-ups, and automate consented Arkesel SMS reminders.',
    tables: ['Patients', 'Appointments', 'Visits', 'Invoices'],
    image: healthcareClinicianImg,
    imageAlt: 'Smiling nurse and clinician in scrubs and white coat inside a clinic office',
    focalClass: 'object-top',
  },
  {
    id: 'education',
    packKey: 'education',
    eyebrow: 'Schools & Academies',
    title: 'Schools, Colleges & Training',
    summary:
      'Track Students or Guardians, organize Programs and cohort Enrollments, issue GHS term invoices, and handle admissions tickets in one place.',
    tables: ['Students', 'Programs', 'Enrollments', 'Invoices'],
    image: educationStudentImg,
    imageAlt: 'Student wearing headphones studying with mobile device and laptop in a study hall',
    focalClass: 'object-[70%_25%]',
  },
  {
    id: 'construction',
    packKey: 'construction_real_estate',
    eyebrow: 'Sites & Real Estate',
    title: 'Construction & Industrial Teams',
    summary:
      'Coordinate active Properties and project Jobs, order materials from Suppliers, track Purchases and Shipments, and control warehouse stock.',
    tables: ['Properties', 'Suppliers', 'Purchases', 'Jobs'],
    image: constructionSiteImg,
    imageAlt: 'Construction and fabrication specialist standing in an industrial workshop',
    focalClass: 'object-top',
  },
  {
    id: 'business',
    packKey: 'financial_services',
    eyebrow: 'Business & Advisory',
    title: 'Corporate & Financial Firms',
    summary:
      'Run editable multi-pipeline Deals, renew Contracts and Policies in one click, sync Gmail/Outlook and WhatsApp calls, and ask Jojo AI.',
    tables: ['Deals', 'Contracts', 'Policies', 'Subscriptions'],
    image: businessPresenterImg,
    imageAlt: 'Business executive presenting strategy in a modern boardroom with laptops',
    focalClass: 'object-top',
  },
  {
    id: 'hospitality',
    packKey: 'food_beverage',
    eyebrow: 'Food & Hospitality',
    title: 'Kitchens, Catering & Venues',
    summary:
      'Manage kitchen Inventory across locations, coordinate Supplier purchases, confirm Bookings and Appointments, and grow repeat Memberships.',
    tables: ['Inventory', 'Bookings', 'Suppliers', 'Memberships'],
    image: hospitalityChefImg,
    imageAlt: 'Chef plating meals inside a commercial restaurant kitchen',
    focalClass: 'object-top',
  },
]
