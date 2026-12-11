require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Complaint = require('../models/Complaint');

const hoursAgo = (hours) => new Date(Date.now() - hours * 3600000);
const daysAgo = (days) => new Date(Date.now() - days * 86400000);

const SEED_USERS = [
  {
    name: 'NammaFix Admin',
    email: 'admin@nammafix.com',
    password: 'Admin@123',
    role: 'admin',
    ward: '',
    department: 'BBMP Central Administration',
    isEmailVerified: true,
    isActive: true,
  },
  {
    name: 'Ramesh Rao',
    email: 'official.koramangala@nammafix.com',
    password: 'Official@123',
    role: 'official',
    ward: 'Koramangala',
    department: 'Roads & Infrastructure',
    isEmailVerified: true,
    isActive: true,
  },
  {
    name: 'Lakshmi Devi',
    email: 'official.indiranagar@nammafix.com',
    password: 'Official@123',
    role: 'official',
    ward: 'Indiranagar',
    department: 'Solid Waste Management',
    isEmailVerified: true,
    isActive: true,
  },
  {
    name: 'Arjun Shetty',
    email: 'citizen1@nammafix.com',
    password: 'Citizen@123',
    role: 'citizen',
    ward: 'Koramangala',
    department: '',
    isEmailVerified: true,
    isActive: true,
  },
  {
    name: 'Priya Nair',
    email: 'citizen2@nammafix.com',
    password: 'Citizen@123',
    role: 'citizen',
    ward: 'Jayanagar',
    department: '',
    isEmailVerified: true,
    isActive: true,
  },
];

const buildSeedComplaints = ({ admin, offKora, offInd, cit1, cit2 }) => [
  {
    title: 'Pothole near Silk Board junction service road',
    description: 'Deep crater near the service road merge causing two-wheelers to swerve.',
    category: 'Pothole',
    ward: 'Koramangala',
    address: 'Outer Ring Road Service Lane, near Silk Board Junction, Koramangala',
    status: 'Assigned',
    priority: 'High',
    createdBy: cit1._id,
    assignedTo: offKora._id,
    createdAt: daysAgo(9),
    updatedAt: daysAgo(8),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit1._id, at: daysAgo(9) },
      {
        status: 'Assigned',
        remark: 'Assigned to Ramesh Rao (Koramangala)',
        updatedBy: admin._id,
        at: daysAgo(8),
      },
    ],
  },
  {
    title: 'Garbage not collected for 4 days, 5th Block',
    description: 'Overflowing dry and wet waste bins near the corner park gate.',
    category: 'Garbage',
    ward: 'Koramangala',
    address: '1st Cross, 5th Block, behind BDA Complex, Koramangala',
    status: 'Pending',
    priority: 'High',
    createdBy: cit1._id,
    assignedTo: null,
    createdAt: daysAgo(4),
    updatedAt: daysAgo(4),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit1._id, at: daysAgo(4) },
    ],
  },
  {
    title: 'Broken stormwater drain slab near 80 Feet Road',
    description: 'Concrete drain cover collapsed leaving a 2-foot gap beside the footpath.',
    category: 'Drainage',
    ward: 'Koramangala',
    address: '80 Feet Road, opposite Bethany High School, Koramangala',
    status: 'In Progress',
    priority: 'High',
    createdBy: cit1._id,
    assignedTo: offKora._id,
    createdAt: daysAgo(5),
    updatedAt: daysAgo(1),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit1._id, at: daysAgo(5) },
      {
        status: 'Assigned',
        remark: 'Assigned to Ramesh Rao (Koramangala)',
        updatedBy: admin._id,
        at: daysAgo(4),
      },
      {
        status: 'In Progress',
        remark: 'Barricades installed; precast concrete slab ordered from BBMP yard.',
        updatedBy: offKora._id,
        at: daysAgo(1),
      },
    ],
  },
  {
    title: 'Streetlight flickering near Ejipura signal',
    description: 'LED fixture keeps blinking through the night at the pedestrian crossing.',
    category: 'Streetlight',
    ward: 'Koramangala',
    address: 'Inner Ring Road, Ejipura Signal Junction, Koramangala',
    status: 'Rejected',
    priority: 'Low',
    createdBy: cit2._id,
    assignedTo: offKora._id,
    createdAt: daysAgo(6),
    updatedAt: daysAgo(5),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit2._id, at: daysAgo(6) },
      {
        status: 'Rejected',
        remark: 'Duplicate report; BESCOM feeder replacement already logged under ref NF-49A002.',
        updatedBy: offKora._id,
        at: daysAgo(5),
      },
    ],
  },
  {
    title: 'Water main valve leakage at 12th Main Indiranagar',
    description: 'Clean water pooling along the curb every morning during supply hours.',
    category: 'Water',
    ward: 'Indiranagar',
    address: '12th Main Road, HAL 2nd Stage, Indiranagar',
    status: 'Resolved',
    priority: 'High',
    createdBy: cit2._id,
    assignedTo: offInd._id,
    createdAt: hoursAgo(42),
    updatedAt: hoursAgo(18),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit2._id, at: hoursAgo(42) },
      {
        status: 'Assigned',
        remark: 'Assigned to Lakshmi Devi (Indiranagar)',
        updatedBy: admin._id,
        at: hoursAgo(36),
      },
      {
        status: 'In Progress',
        remark: 'BWSSB joint inspection started; valve excavation underway.',
        updatedBy: offInd._id,
        at: hoursAgo(26),
      },
      {
        status: 'Resolved',
        remark: 'Replaced worn valve gasket and pressure-tested line.',
        updatedBy: offInd._id,
        at: hoursAgo(18),
      },
    ],
  },
  {
    title: 'Overflowing compost bin behind CMH Road metro',
    description: 'Wet waste spilled onto footpath near the east metro exit.',
    category: 'Garbage',
    ward: 'Indiranagar',
    address: 'CMH Road, near Indiranagar Metro Station East Gate',
    status: 'In Progress',
    priority: 'Medium',
    createdBy: cit1._id,
    assignedTo: offInd._id,
    createdAt: daysAgo(2),
    updatedAt: hoursAgo(10),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit1._id, at: daysAgo(2) },
      {
        status: 'Assigned',
        remark: 'Assigned to Lakshmi Devi (Indiranagar)',
        updatedBy: admin._id,
        at: hoursAgo(30),
      },
      {
        status: 'In Progress',
        remark: 'Sanitation auto-tipper rerouted to clear accumulated waste.',
        updatedBy: offInd._id,
        at: hoursAgo(10),
      },
    ],
  },
  {
    title: 'Fallen tree branch blocking footpath on 4th Block',
    description: 'Dry branch leaning across pedestrian walkway after last night wind.',
    category: 'Other',
    ward: 'Jayanagar',
    address: '11th Main, 4th Block, near Cool Joint, Jayanagar',
    status: 'Resolved',
    priority: 'Medium',
    createdBy: cit2._id,
    assignedTo: null,
    createdAt: hoursAgo(30),
    updatedAt: hoursAgo(14),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit2._id, at: hoursAgo(30) },
      {
        status: 'Resolved',
        remark: 'BBMP forest cell cleared branch and swept walkway.',
        updatedBy: admin._id,
        at: hoursAgo(14),
      },
    ],
  },
  {
    title: 'Streetlights dark along ITPL Main Road stretch',
    description: 'Four consecutive poles off between Hope Farm and Brookefield.',
    category: 'Streetlight',
    ward: 'Whitefield',
    address: 'ITPL Main Road, near AECS Layout bus stop, Whitefield',
    status: 'Pending',
    priority: 'High',
    createdBy: cit1._id,
    assignedTo: null,
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit1._id, at: daysAgo(3) },
    ],
  },
  {
    title: 'Sewage backflow near 27th Main HSR Sector 1',
    description: 'Manhole overflowing slowly near residential apartment driveway.',
    category: 'Drainage',
    ward: 'HSR Layout',
    address: '27th Main Road, Sector 1, near NIFT College, HSR Layout',
    status: 'Assigned',
    priority: 'High',
    createdBy: cit2._id,
    assignedTo: offKora._id,
    createdAt: daysAgo(2),
    updatedAt: daysAgo(1),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit2._id, at: daysAgo(2) },
      {
        status: 'Assigned',
        remark: 'Assigned to Ramesh Rao for emergency desilting coordination.',
        updatedBy: admin._id,
        at: daysAgo(1),
      },
    ],
  },
  {
    title: 'Uneven road patch after cable trenching on 16th Main',
    description: 'Unpaved trench strip across carriageway causing bus slowdown.',
    category: 'Pothole',
    ward: 'BTM Layout',
    address: '16th Main Road, BTM 2nd Stage, near Udupi Garden Park',
    status: 'Pending',
    priority: 'Medium',
    createdBy: cit1._id,
    assignedTo: null,
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit1._id, at: daysAgo(2) },
    ],
  },
  {
    title: 'Low water pressure on 8th Cross Malleshwaram',
    description: 'Morning supply pressure dropped sharply for the last three days.',
    category: 'Water',
    ward: 'Malleshwaram',
    address: '8th Cross Road, near Sai Baba Temple, Malleshwaram',
    status: 'Resolved',
    priority: 'Medium',
    createdBy: cit2._id,
    assignedTo: null,
    createdAt: hoursAgo(50),
    updatedAt: hoursAgo(22),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit2._id, at: hoursAgo(50) },
      {
        status: 'Resolved',
        remark: 'Airlock cleared in distribution sub-main; normal pressure restored.',
        updatedBy: admin._id,
        at: hoursAgo(22),
      },
    ],
  },
  {
    title: 'Stray construction debris dumped on Outer Ring service lane',
    description: 'Two loads of concrete rubble blocking the cycle lane.',
    category: 'Garbage',
    ward: 'Marathahalli',
    address: 'ORR Service Road, near Kalamandir, Marathahalli',
    status: 'In Progress',
    priority: 'Medium',
    createdBy: cit1._id,
    assignedTo: offInd._id,
    createdAt: daysAgo(4),
    updatedAt: daysAgo(1),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit1._id, at: daysAgo(4) },
      {
        status: 'Assigned',
        remark: 'Assigned to Lakshmi Devi for solid-waste enforcement.',
        updatedBy: admin._id,
        at: daysAgo(3),
      },
      {
        status: 'In Progress',
        remark: 'Penalty notice served; debris clearance tractor scheduled.',
        updatedBy: offInd._id,
        at: daysAgo(1),
      },
    ],
  },
  {
    title: 'Broken park bench and missing bollard at Bugle Rock',
    description: 'Corner bollard missing allowing two-wheelers onto walking path.',
    category: 'Other',
    ward: 'Basavanagudi',
    address: 'Bugle Rock Park North Entrance, Basavanagudi',
    status: 'Pending',
    priority: 'Low',
    createdBy: cit2._id,
    assignedTo: null,
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit2._id, at: daysAgo(1) },
    ],
  },
  {
    title: 'Clogged roadside shoulder drain near 24th Main JP Nagar',
    description: 'Silt accumulation prevents rainwater from entering storm grate.',
    category: 'Drainage',
    ward: 'JP Nagar',
    address: '24th Main Road, 2nd Phase, near Central Mall, JP Nagar',
    status: 'Resolved',
    priority: 'Medium',
    createdBy: cit2._id,
    assignedTo: null,
    createdAt: hoursAgo(36),
    updatedAt: hoursAgo(12),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit2._id, at: hoursAgo(36) },
      {
        status: 'Resolved',
        remark: 'Grate lifted and silt cleared before evening showers.',
        updatedBy: admin._id,
        at: hoursAgo(12),
      },
    ],
  },
  {
    title: 'Faded pedestrian zebra crossing near Yelahanka New Town',
    description: 'School zone crossing markings completely worn off.',
    category: 'Other',
    ward: 'Yelahanka',
    address: 'Mother Dairy Circle, Yelahanka New Town',
    status: 'Rejected',
    priority: 'Low',
    createdBy: cit1._id,
    assignedTo: null,
    createdAt: daysAgo(7),
    updatedAt: daysAgo(6),
    history: [
      { status: 'Pending', remark: 'Complaint submitted', updatedBy: cit1._id, at: daysAgo(7) },
      {
        status: 'Rejected',
        remark: 'Road scheduled for full white-topping resurfacing next week; markings follow paving.',
        updatedBy: admin._id,
        at: daysAgo(6),
      },
    ],
  },
];

const seedDatabase = async () => {
  try {
    await connectDB();

    let createdUsers = 0;
    let skippedUsers = 0;
    const usersByEmail = {};

    for (const userData of SEED_USERS) {
      let user = await User.findOne({ email: userData.email.toLowerCase() });
      if (user) {
        if (!user.isEmailVerified || user.isActive === false) {
          user.isEmailVerified = true;
          user.isActive = true;
          await user.save({ validateBeforeSave: false });
        }
        skippedUsers += 1;
        console.log(`Skipped existing user: ${userData.email} (${user.role})`);
      } else {
        user = await User.create(userData);
        createdUsers += 1;
        console.log(`Created user: ${userData.email} (${user.role})`);
      }
      usersByEmail[userData.email] = user;
    }

    const complaintFixtures = buildSeedComplaints({
      admin: usersByEmail['admin@nammafix.com'],
      offKora: usersByEmail['official.koramangala@nammafix.com'],
      offInd: usersByEmail['official.indiranagar@nammafix.com'],
      cit1: usersByEmail['citizen1@nammafix.com'],
      cit2: usersByEmail['citizen2@nammafix.com'],
    });

    let createdComplaints = 0;
    let skippedComplaints = 0;

    for (const item of complaintFixtures) {
      const existing = await Complaint.findOne({ title: item.title });
      if (existing) {
        skippedComplaints += 1;
      } else {
        await Complaint.create(item);
        createdComplaints += 1;
      }
    }

    console.log(
      `Seed complete. Users (created: ${createdUsers}, skipped: ${skippedUsers}) | Complaints (created: ${createdComplaints}, skipped: ${skippedComplaints})`
    );
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error(`Seed failed: ${error.message}`);
    process.exit(1);
  }
};

seedDatabase();
