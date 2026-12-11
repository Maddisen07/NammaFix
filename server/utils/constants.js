const ROLES = ['citizen', 'official', 'admin'];

const CATEGORIES = [
  'Pothole',
  'Garbage',
  'Streetlight',
  'Water',
  'Drainage',
  'Other',
];

const STATUSES = [
  'Pending',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

const PRIORITIES = ['Low', 'Medium', 'High'];

// Complete 198 BBMP wards of Bengaluru + standard area names used in seed records (sorted A-Z)
const RAW_WARDS = [
  'A. Narayanapura', 'Adugodi', 'Agaram', 'Agrahara Dasarahalli', 'Anjanapura',
  'Arakere', 'Aramanenagar', 'Attiguppe', 'Attur', 'Azadnagar',
  'BTM Layout', 'Bagalagunte', 'Banashankari', 'Banashankari Temple', 'Banaswadi',
  'Bapujinagar', 'Basavanagudi', 'Basavanapura', 'Basaveshwaranagar', 'Begur',
  'Bellandur', 'Benniganahalli', 'Bharathinagar', 'Bilekahalli', 'Binnipete',
  'Bommanahalli', 'Byatarayanapura', 'Byrasandra', 'C. V. Raman Nagar', 'Chalavadipalya',
  'Chamarajapet', 'Chickpete', 'Chikkalasandra', 'Chokkasandra', 'Chowdeshwari Ward',
  'Cottonpet', 'Dattathreya Temple', 'Dayanandanagar', 'Deepanjalinagar', 'Devarajeevanahalli',
  'Devasandra', 'Dharmarayaswamy Temple', 'Dodda Bidarkallu', 'Doddabommasandra', 'Doddanekkundi',
  'Domlur', 'Dr. Rajkumar', 'Ejipura', 'Gali Anjaneya Temple', 'Gandhinagar',
  'Ganesh Mandira', 'Ganganagar', 'Gangenahalli', 'Garudacharpalya', 'Gayathrinagar',
  'Girinagar', 'Gottigere', 'Govindarajanagar', 'Gurappanapalya', 'H. M. T.',
  'HAL Airport', 'HBR Layout', 'HSR Layout', 'Hagadooru', 'Hampinagar',
  'Hanumanthanagar', 'Hebbal', 'Hebbala', 'Hegganahalli', 'Hemmigepura',
  'Herohalli', 'Hombegowdanagar', 'Hongasandra', 'Hoodi', 'Horamavu',
  'Hosahalli', 'Hosakerehalli', 'Hosathippasandra', 'Hoysalanagar', 'Indiranagar',
  'J. P. Nagar', 'J. P. Park', 'JP Nagar', 'Jagjivanram Nagar', 'Jakkasandra',
  'Jakkur', 'Jalahalli', 'Jaraganahalli', 'Jayachamarajendranagar', 'Jayamahal',
  'Jayanagar', 'Jayanagar East', 'Jeevanabima Nagar', 'Jnanabharathi', 'Jogupalya',
  'K. R. Puram', 'KR Puram', 'Kacharakanahalli', 'Kadugondanahalli', 'Kadugudi',
  'Kadumalleshwara', 'Kamakshipalya', 'Kammanahalli', 'Karisandra', 'Kathriguppe',
  'Kavalbyrasandra', 'Kaveripura', 'Kempegowda Ward', 'Kempapura Agrahara', 'Kengeri',
  'Kodigehalli', 'Konanakunte', 'Konena Agrahara', 'Koramangala', 'Kottigepalya',
  'Krishnarajapuram', 'Krishnarajendra Market', 'Kumaraswamy Layout', 'Kushalnagar', 'Kuvempunagar',
  'Laggere', 'Lakkasandra', 'Lakshmidevinagar', 'Lingarajapuram', 'Madiwala',
  'Mahalakshmipuram', 'Mallasandra', 'Malleshwaram', 'Mangammanapalya', 'Manorayanapalya',
  'Marappana Palya', 'Marathahalli', 'Marenahalli', 'Maruthi Mandira', 'Maruthisevanagar',
  'Mathikere', 'Moodalapalya', 'Muneshwaranagar', 'Nagarabhavi', 'Nagapura',
  'Nagavara', 'Nandini Layout', 'Nayandahalli', 'Neelasandra', 'Okalipuram',
  'Padarayanapura', 'Padmanabhanagar', 'Pattabhiramnagar', 'Peenya Industrial Area', 'Prakashnagar',
  'Pulakeshinagar', 'Puttenahalli', 'Radhakrishna Temple', 'Rajagopalanagar', 'Rajajinagar',
  'Rajamahal', 'Rajarajeshwarinagar', 'Ramamurthynagar', 'Ramaswamypalya', 'Rayapuram',
  'S. K. Garden', 'Sagayarapuram', 'Sampangiramanagar', 'Sanjaynagar', 'Sarakki',
  'Sarvagnanagar', 'Shakambarinagar', 'Shakthiganapathinagar', 'Shankara Matha', 'Shanthalanagar',
  'Shanthinagar', 'Shettyhalli', 'Shivajinagar', 'Shivanagar', 'Siddapura',
  'Singasandra', 'Srinagar', 'Srirama Mandir', 'Subhashnagar', 'Subrahmanyanagar',
  'Suddamaguntepalya', 'Suddaguntepalya', 'Sunkenahalli', 'T. Dasarahalli', 'Thanisandra',
  'Ullalu', 'Ulsoor', 'Uttarahalli', 'Vannarpet', 'Varthur',
  'Vasanthapura', 'Vasanthnagar', 'Vidyaranyapura', 'Vidyapeetha', 'Vignananagar',
  'Vijaynagar', 'Vijinapura', 'Vishwanatha Nagenahalli', 'Visvesvarapuram', 'Vrishabhavathi',
  'Whitefield', 'Yediyur', 'Yelahanka', 'Yelahanka Satellite Town', 'Yelachenahalli',
  'Yeshwanthpura',
];

const WARDS = [...new Set(RAW_WARDS.filter((w) => w !== 'Suddamaguntepalya' && w !== 'K. R. Puram'))].sort(
  (a, b) => a.localeCompare(b)
);

// Allowed forward status transitions; terminal states (Resolved, Rejected) cannot revert.
const ALLOWED_STATUS_TRANSITIONS = {
  Pending: ['Assigned', 'In Progress', 'Resolved', 'Rejected'],
  Assigned: ['In Progress', 'Resolved', 'Rejected'],
  'In Progress': ['Resolved', 'Rejected'],
  Resolved: [],
  Rejected: [],
};

module.exports = {
  ROLES,
  CATEGORIES,
  STATUSES,
  PRIORITIES,
  WARDS,
  ALLOWED_STATUS_TRANSITIONS,
};
