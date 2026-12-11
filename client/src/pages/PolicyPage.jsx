import { Link } from 'react-router-dom';

const POLICY_CONTENT = {
  privacy: {
    eyebrow: 'Legal & Data Policy',
    title: 'Privacy Policy',
    updated: '10 Dec 2026',
    sections: [
      {
        heading: '1. What Data We Collect',
        body: [
          'When you create a citizen account or sign in as ward staff, NammaFix collects your name, email address, hashed password, role, and assigned or selected Bengaluru ward.',
          'When you submit a civic complaint, we collect the complaint title, category, description, street address, mandatory ward name, optional uploaded photograph, and optional browser geolocation coordinates if you choose to share them.',
        ],
      },
      {
        heading: '2. How Your Data and OTP Emails Are Used',
        body: [
          'Your account details and complaint records are used solely to route grievances to the appropriate ward official, display status history timelines, and compute anonymised ward-level aggregate statistics.',
          'When email OTP verification is enabled on a deployment with configured SMTP mail credentials, one-time verification codes are sent strictly to confirm account ownership and prevent automated spam. OTP codes are short-lived and are never shared with third parties or used for marketing.',
          'On the community "Issues in your ward" board and the public statistics endpoint, personal identifiers such as reporter names and email addresses are withheld.',
        ],
      },
      {
        heading: '3. Data Retention',
        body: [
          'Complaint records and status audit trails are retained in the portal database for the lifetime of this academic project deployment so citizens and reviewers can verify end-to-end resolution history.',
          'Session tokens (JWT) and accessibility preferences (text size, high-contrast mode, language) are stored locally in your browser and cleared or updated according to your session state.',
        ],
      },
    ],
  },
  terms: {
    eyebrow: 'Portal Guidelines',
    title: 'Terms of Use',
    updated: '10 Dec 2026',
    sections: [
      {
        heading: '1. Academic Nature of the Portal',
        body: [
          'NammaFix is a student-built academic assessment project demonstrating civic grievance tracking for Bengaluru wards. It is not an official portal of BBMP, GBA, or the Government of Karnataka.',
          'Do not rely on this prototype for life-safety emergencies, fire hazards, or urgent medical incidents. For real emergencies in Bengaluru, contact official emergency services (112) or BBMP helpline (1533).',
        ],
      },
      {
        heading: '2. Acceptable Submissions',
        body: [
          'Citizens agree to submit accurate civic issue descriptions, select the correct ward, and avoid uploading offensive, unrelated, or unlawful photographs.',
          'Ward officials and administrators must restrict updates to legitimate grievance remarks and accurate status transitions.',
        ],
      },
      {
        heading: '3. Availability',
        body: [
          'Because this portal runs on academic hosting infrastructure, occasional downtime or scheduled database resets may occur without prior notice.',
        ],
      },
    ],
  },
  accessibility: {
    eyebrow: 'Accessibility Commitment',
    title: 'Accessibility Statement',
    updated: '10 Dec 2026',
    sections: [
      {
        heading: '1. Built-in Display & Navigation Controls',
        body: [
          'Every page includes a top utility bar with a "Skip to main content" link as the first keyboard-focusable element, text size toggles (A-, A, A+), a persistent High Contrast mode, and an English / ಕನ್ನಡ interface toggle for key navigation and landing controls.',
        ],
      },
      {
        heading: '2. Keyboard, Contrast, and Motion Support',
        body: [
          'All interactive elements provide visible focus rings, minimum 44px touch targets on primary form inputs and buttons, semantic landmarks (header, nav, main, footer), and WCAG AA colour contrast.',
          'Animations across transitions, statistics counters, stepper progress, and the notice ticker strictly respect your operating system or browser "prefers-reduced-motion: reduce" setting.',
        ],
      },
      {
        heading: '3. Known Limitations & Feedback',
        body: [
          'Data visualisations on the administrator analytics dashboard use SVG charts paired with summary tables so key ward figures remain readable without relying on colour alone. If you encounter an accessibility barrier, reach out via the Contact / Help page.',
        ],
      },
    ],
  },
  contact: {
    eyebrow: 'Citizen Helpdesk',
    title: 'Contact & Help',
    updated: '10 Dec 2026',
    sections: [
      {
        heading: '1. Portal Support Desk',
        body: [
          'For questions regarding NammaFix accounts, ward coverage across Bengaluru BBMP wards, or reporting display issues on this academic portal, contact the student project team.',
          'Support email: support@nammafix.example | Hours: Monday to Saturday, 09:30 AM – 05:30 PM IST.',
        ],
      },
      {
        heading: '2. Real Civic Emergencies in Bengaluru',
        body: [
          'Because NammaFix is an academic project and not an official service of any government body, urgent civic hazards in Bengaluru (fallen trees, flooding, exposed live wires) should be reported directly to official municipal helplines such as 1533 (BBMP Sahaaya) or 112 (Emergency Response).',
        ],
      },
      {
        heading: '3. Quick Navigation',
        body: [
          'Citizens can sign in or register from the Home page to lodge a grievance, inspect status history timelines, upvote ward issues, and print an official complaint receipt.',
        ],
      },
    ],
  },
};

export default function PolicyPage({ pageKey }) {
  const doc = POLICY_CONTENT[pageKey] || POLICY_CONTENT.privacy;

  return (
    <article className="policy-article">
      <div className="page-header">
        <span className="eyebrow">{doc.eyebrow}</span>
        <h1 className="page-title">{doc.title}</h1>
        <p className="page-subtitle">Last updated: {doc.updated}</p>
      </div>

      {doc.sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          {section.body.map((paragraph, index) => (
            <p key={index} style={{ marginBottom: '0.75rem', lineHeight: 1.7 }}>
              {paragraph}
            </p>
          ))}
        </section>
      ))}

      <div style={{ marginTop: '2rem', paddingTop: '1.25rem', borderTop: '1px solid var(--color-border)' }}>
        <Link to="/" className="btn btn-outline">
          Return to Home
        </Link>
      </div>
    </article>
  );
}
