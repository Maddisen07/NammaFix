export const ROLES = ['citizen', 'official', 'admin'];

export const CATEGORIES = [
  'Pothole',
  'Garbage',
  'Streetlight',
  'Water',
  'Drainage',
  'Other',
];

export const STATUSES = [
  'Pending',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

export const PRIORITIES = ['Low', 'Medium', 'High'];

// Complete 198 BBMP wards of Bengaluru + standard area names used in seed records (sorted A-Z)
export const WARDS = [
  'A. Narayanapura', 'Adugodi', 'Agaram', 'Agrahara Dasarahalli', 'Anjanapura',
  'Arakere', 'Aramanenagar', 'Attiguppe', 'Attur', 'Azadnagar',
  'Bagalagunte', 'Banashankari', 'Banashankari Temple', 'Banaswadi', 'Bapujinagar',
  'Basavanagudi', 'Basavanapura', 'Basaveshwaranagar', 'Begur', 'Bellandur',
  'Benniganahalli', 'Bharathinagar', 'Bilekahalli', 'Binnipete', 'Bommanahalli',
  'BTM Layout', 'Byatarayanapura', 'Byrasandra', 'C. V. Raman Nagar', 'Chalavadipalya',
  'Chamarajapet', 'Chickpete', 'Chikkalasandra', 'Chokkasandra', 'Chowdeshwari Ward',
  'Cottonpet', 'Dattathreya Temple', 'Dayanandanagar', 'Deepanjalinagar', 'Devarajeevanahalli',
  'Devasandra', 'Dharmarayaswamy Temple', 'Dodda Bidarkallu', 'Doddabommasandra', 'Doddanekkundi',
  'Domlur', 'Dr. Rajkumar', 'Ejipura', 'Gali Anjaneya Temple', 'Gandhinagar',
  'Ganesh Mandira', 'Ganganagar', 'Gangenahalli', 'Garudacharpalya', 'Gayathrinagar',
  'Girinagar', 'Gottigere', 'Govindarajanagar', 'Gurappanapalya', 'H. M. T.',
  'Hagadooru', 'HAL Airport', 'Hampinagar', 'Hanumanthanagar', 'HBR Layout',
  'Hebbal', 'Hebbala', 'Hegganahalli', 'Hemmigepura', 'Herohalli',
  'Hombegowdanagar', 'Hongasandra', 'Hoodi', 'Horamavu', 'Hosahalli',
  'Hosakerehalli', 'Hosathippasandra', 'Hoysalanagar', 'HSR Layout', 'Indiranagar',
  'J. P. Nagar', 'J. P. Park', 'Jagjivanram Nagar', 'Jakkasandra', 'Jakkur',
  'Jalahalli', 'Jaraganahalli', 'Jayachamarajendranagar', 'Jayamahal', 'Jayanagar',
  'Jayanagar East', 'Jeevanabima Nagar', 'Jnanabharathi', 'Jogupalya', 'JP Nagar',
  'Kacharakanahalli', 'Kadugondanahalli', 'Kadugudi', 'Kadumalleshwara', 'Kamakshipalya',
  'Kammanahalli', 'Karisandra', 'Kathriguppe', 'Kavalbyrasandra', 'Kaveripura',
  'Kempegowda Ward', 'Kempapura Agrahara', 'Kengeri', 'Kodigehalli', 'Konanakunte',
  'Konena Agrahara', 'Koramangala', 'Kottigepalya', 'KR Puram', 'Krishnarajapuram',
  'Krishnarajendra Market', 'Kumaraswamy Layout', 'Kushalnagar', 'Kuvempunagar', 'Laggere',
  'Lakkasandra', 'Lakshmidevinagar', 'Lingarajapuram', 'Madiwala', 'Mahalakshmipuram',
  'Mallasandra', 'Malleshwaram', 'Mangammanapalya', 'Manorayanapalya', 'Marappana Palya',
  'Marathahalli', 'Marenahalli', 'Maruthi Mandira', 'Maruthisevanagar', 'Mathikere',
  'Moodalapalya', 'Muneshwaranagar', 'Nagarabhavi', 'Nagapura', 'Nagavara',
  'Nandini Layout', 'Nayandahalli', 'Neelasandra', 'Okalipuram', 'Padarayanapura',
  'Padmanabhanagar', 'Pattabhiramnagar', 'Peenya Industrial Area', 'Prakashnagar', 'Pulakeshinagar',
  'Puttenahalli', 'Radhakrishna Temple', 'Rajagopalanagar', 'Rajajinagar', 'Rajamahal',
  'Rajarajeshwarinagar', 'Ramamurthynagar', 'Ramaswamypalya', 'Rayapuram', 'S. K. Garden',
  'Sagayarapuram', 'Sampangiramanagar', 'Sanjaynagar', 'Sarakki', 'Sarvagnanagar',
  'Shakambarinagar', 'Shakthiganapathinagar', 'Shankara Matha', 'Shanthalanagar', 'Shanthinagar',
  'Shettyhalli', 'Shivajinagar', 'Shivanagar', 'Siddapura', 'Singasandra',
  'Srinagar', 'Srirama Mandir', 'Subhashnagar', 'Subrahmanyanagar', 'Suddaguntepalya',
  'Sunkenahalli', 'T. Dasarahalli', 'Thanisandra', 'Ullalu', 'Ulsoor',
  'Uttarahalli', 'Vannarpet', 'Varthur', 'Vasanthapura', 'Vasanthnagar',
  'Vidyaranyapura', 'Vidyapeetha', 'Vignananagar', 'Vijaynagar', 'Vijinapura',
  'Vishwanatha Nagenahalli', 'Visvesvarapuram', 'Vrishabhavathi', 'Whitefield', 'Yediyur',
  'Yelahanka', 'Yelahanka Satellite Town', 'Yelachenahalli', 'Yeshwanthpura',
];

export const ALLOWED_STATUS_TRANSITIONS = {
  Pending: ['Assigned', 'In Progress', 'Resolved', 'Rejected'],
  Assigned: ['In Progress', 'Resolved', 'Rejected'],
  'In Progress': ['Resolved', 'Rejected'],
  Resolved: [],
  Rejected: [],
};

export const getDashboardPath = (role) => {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'official':
      return '/official';
    case 'citizen':
    default:
      return '/citizen';
  }
};
