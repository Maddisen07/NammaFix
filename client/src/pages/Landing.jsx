import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { getDashboardPath } from '../utils/constants';
import Loader from '../components/Loader';
import CountUp from '../components/CountUp';

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Report',
    desc: 'Log the issue category, pick your Bengaluru ward, add the landmark, and attach a photo.',
  },
  {
    num: '02',
    title: 'Assigned',
    desc: 'Portal admins route the complaint to the ward official responsible for that area.',
  },
  {
    num: '03',
    title: 'Fixed',
    desc: 'The ward official inspects the site, posts field updates, and marks the work resolved.',
  },
  {
    num: '04',
    title: 'Verified',
    desc: 'Every remark is preserved in the timeline and citizens rate the completed fix 1 to 5.',
  },
];

const NOTICE_ITEMS = [
  'All 198 Bengaluru BBMP wards covered across pothole, garbage, streetlight, water, and drainage grievances.',
  'Mandatory ward selection ensures every new filing reaches the correct ward official immediately.',
  'Academic prototype notice: For real municipal emergencies in Bengaluru, call BBMP Sahaaya (1533) or 112.',
];

const FAQ_ITEMS = [
  {
    id: 'faq-1',
    q: 'Who can file a civic complaint on NammaFix?',
    a: 'Any resident with a citizen account can log grievances across Bengaluru BBMP wards, track status updates, upvote ward issues raised by neighbours, and rate completed resolutions.',
  },
  {
    id: 'faq-2',
    q: 'Why is selecting my ward mandatory before submission?',
    a: 'Ward officials only have access to grievances inside their assigned Bengaluru ward. Requiring a manual ward choice prevents misrouting and removes guesswork.',
  },
  {
    id: 'faq-3',
    q: 'How long does it take to review and resolve a complaint?',
    a: 'Complaints open for more than 7 days without reaching Resolved or Rejected status automatically display an overdue marker on citizen and staff ledgers.',
  },
  {
    id: 'faq-4',
    q: 'Is NammaFix an official BBMP or Government of Karnataka portal?',
    a: 'No. NammaFix is an academic college assessment project built to demonstrate civic grievance tracking and is not affiliated with any government authority.',
  },
];

export default function Landing() {
  const { isAuthenticated, user, loading, sessionExpired, clearSessionExpired } = useAuth();
  const { t } = useAccessibility();
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [tickerPaused, setTickerPaused] = useState(false);
  const [openFaqId, setOpenFaqId] = useState('faq-1');

  useEffect(() => {
    document.title = 'NammaFix – Citizen Grievance Redressal Portal, Bengaluru';

    let active = true;
    api
      .get('/public/stats')
      .then((res) => {
        if (active) setStats(res.data?.data || null);
      })
      .catch(() => {
        if (active) setStats(null);
      })
      .finally(() => {
        if (active) setStatsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <Loader fullPage label="Loading NammaFix..." />;
  }

  if (isAuthenticated && user) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  const servicesList = [
    {
      label: t('serviceReport'),
      hint: 'Citizen portal',
      to: '/login/citizen',
    },
    {
      label: t('serviceTrack'),
      hint: 'Status & timeline',
      to: '/login/citizen',
    },
    {
      label: t('serviceCommunity'),
      hint: 'Ward upvotes',
      to: '/login/citizen',
    },
    {
      label: t('serviceRate'),
      hint: '1–5 resolution rating',
      to: '/login/citizen',
    },
  ];

  return (
    <div>
      {sessionExpired && (
        <div
          className="notice-banner"
          role="status"
          style={{
            maxWidth: '720px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span>Your session has expired. Please sign in again to continue.</span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={clearSessionExpired}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="ticker-bar" role="region" aria-label={t('latestUpdates')}>
        <span className="ticker-label">{t('latestUpdates')}</span>
        <div className="ticker-viewport">
          <div className={`ticker-track ${tickerPaused ? 'is-paused' : ''}`}>
            <span>{NOTICE_ITEMS.join('   •   ')}</span>
            <span aria-hidden="true">{NOTICE_ITEMS.join('   •   ')}</span>
          </div>
        </div>
        <button
          type="button"
          className="ticker-pause-btn"
          onClick={() => setTickerPaused((prev) => !prev)}
        >
          {tickerPaused ? t('resumeTicker') : t('pauseTicker')}
        </button>
      </div>

      <section className="landing-centered-hero" aria-labelledby="landing-headline">
        <p className="eyebrow">{t('tagline')}</p>
        <h1 id="landing-headline" className="hero-headline">
          {t('heroHeadline')}
        </h1>
        <p className="hero-lead">{t('heroLead')}</p>
      </section>

      <section className="chooser-group" aria-label="Choose how to sign in">
        <div className="chooser-grid">
          <div className="chooser-panel chooser-citizen">
            <div>
              <p className="eyebrow">{t('citizenCardEyebrow')}</p>
              <h2 className="chooser-title">{t('citizenCardTitle')}</h2>
              <p className="chooser-desc">{t('citizenCardDesc')}</p>
            </div>
            <div className="chooser-actions">
              <Link to="/login/citizen" className="btn btn-primary btn-lg">
                {t('signIn')}
              </Link>
              <Link to="/register" className="btn btn-outline btn-lg">
                {t('createAccount')}
              </Link>
            </div>
          </div>

          <div className="chooser-panel chooser-staff">
            <div>
              <p className="eyebrow">{t('staffCardEyebrow')}</p>
              <h2 className="chooser-title">{t('staffCardTitle')}</h2>
              <p className="chooser-desc">{t('staffCardDesc')}</p>
            </div>
            <div className="chooser-actions">
              <Link to="/login/admin" className="btn btn-secondary btn-lg">
                {t('staffSignIn')}
              </Link>
            </div>
          </div>
        </div>

        <p className="chooser-footnote">{t('wardOfficialsNote')}</p>
      </section>

      <section className="services-section" aria-labelledby="services-heading">
        <p className="eyebrow">Portal Directory</p>
        <h2 id="services-heading" className="section-heading" style={{ marginBottom: '0.85rem' }}>
          {t('servicesHeading')}
        </h2>
        <ul className="services-list">
          {servicesList.map((item) => (
            <li key={item.label} className="services-item">
              <Link to={item.to} className="services-link">
                <span>{item.label}</span>
                <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>
                  {item.hint} →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="live-stats-strip" aria-label={t('statsEyebrow')}>
        <p className="eyebrow" style={{ marginBottom: 0 }}>
          {t('statsEyebrow')}
        </p>
        {statsLoading ? (
          <div className="skeleton-stack" aria-busy="true" aria-label="Loading public statistics">
            <div className="skeleton-line skeleton-line-lg" />
            <div className="skeleton-line skeleton-line-sm" />
          </div>
        ) : (
          <div className="live-stats-grid">
            <div className="live-stat-item">
              <div className="live-stat-num-lg">
                {stats ? <CountUp value={stats.totalReported} /> : '—'}
              </div>
              <div className="summary-label">{t('totalReported')}</div>
            </div>
            <div className="live-stat-item">
              <div className="live-stat-num-md">
                {stats ? <CountUp value={stats.totalResolved} /> : '—'}
              </div>
              <div className="summary-label">{t('resolved')}</div>
            </div>
            <div className="live-stat-item">
              <div className="live-stat-num-sm">
                {stats ? (
                  <CountUp value={Number(stats.avgDaysToFix)} decimals={1} suffix=" days" />
                ) : (
                  '—'
                )}
              </div>
              <div className="summary-label">{t('avgDaysToFix')}</div>
            </div>
          </div>
        )}
      </section>

      <section className="how-section" aria-labelledby="how-it-works-heading">
        <p className="eyebrow">How it works</p>
        <h2 id="how-it-works-heading" className="section-heading">
          {t('howHeading')}
        </h2>

        <ol className="how-grid">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <li key={step.num} className="how-step-card">
              <span className="step-index">{step.num}</span>
              <h3 className="step-title">{step.title}</h3>
              <p className="step-desc">{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="helpline-section" aria-labelledby="helpline-heading">
        <div className="helpline-box">
          <div style={{ textAlign: 'left' }}>
            <p className="eyebrow" style={{ marginBottom: '0.2rem' }}>
              Citizen Support Desk
            </p>
            <h2 id="helpline-heading" className="section-heading" style={{ marginBottom: '0.25rem' }}>
              {t('helplineHeading')}
            </h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--color-muted)' }}>
              Portal help: <span className="mono">support@nammafix.example</span> · Real civic emergencies in Bengaluru: call BBMP <span className="mono">1533</span> or <span className="mono">112</span>.
            </p>
          </div>
          <Link to="/contact" className="btn btn-outline">
            Help &amp; Contact Page
          </Link>
        </div>
      </section>

      <section className="faq-section" aria-labelledby="faq-heading">
        <p className="eyebrow">Information</p>
        <h2 id="faq-heading" className="section-heading" style={{ marginBottom: '0.85rem' }}>
          {t('faqHeading')}
        </h2>

        <div className="faq-list">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div key={item.id} className="faq-item">
                <h3 className="faq-heading">
                  <button
                    type="button"
                    className="faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={`${item.id}-panel`}
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  >
                    <span>{item.q}</span>
                    <span className="faq-chevron" aria-hidden="true">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                </h3>
                <div
                  id={`${item.id}-panel`}
                  className={`accordion-panel ${isOpen ? 'is-open' : ''}`}
                >
                  <div className="accordion-inner">
                    <div className="accordion-body">{item.a}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
