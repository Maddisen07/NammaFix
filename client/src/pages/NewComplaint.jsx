import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useToast } from '../context/ToastContext';
import { CATEGORIES, PRIORITIES, WARDS } from '../utils/constants';
import CategoryIcon from '../components/CategoryIcon';
import ErrorMessage from '../components/ErrorMessage';

const validateComplaintField = (name, value) => {
  switch (name) {
    case 'title':
      if (!value.trim()) return 'Issue title is required.';
      if (value.trim().length > 150) return 'Title cannot exceed 150 characters.';
      return '';
    case 'category':
      if (!value) return 'Please select a category.';
      return '';
    case 'ward':
      if (!value) return 'Please select your ward';
      return '';
    case 'address':
      if (!value.trim()) return 'Location address or landmark is required.';
      if (value.trim().length > 300) return 'Address cannot exceed 300 characters.';
      return '';
    case 'description':
      if (!value.trim()) return 'Please describe the issue.';
      if (value.trim().length > 2000) return 'Description cannot exceed 2000 characters.';
      return '';
    case 'imageUrl':
      if (value.trim()) {
        try {
          const parsed = new URL(value.trim());
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return 'Image URL must start with http:// or https://.';
          }
        } catch {
          return 'Please enter a valid image URL (e.g. https://example.com/photo.jpg).';
        }
      }
      return '';
    default:
      return '';
  }
};

export default function NewComplaint() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [values, setValues] = useState({
    title: '',
    category: '',
    ward: '',
    priority: 'Medium',
    address: '',
    description: '',
    imageUrl: '',
  });
  const [location, setLocation] = useState(null);
  const [locStatus, setLocStatus] = useState('');
  const [locating, setLocating] = useState(false);

  const [imageFile, setImageFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [cloudinaryEnabled, setCloudinaryEnabled] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const errorSummaryRef = useRef(null);

  const fieldRefs = {
    title: useRef(null),
    category: useRef(null),
    ward: useRef(null),
    address: useRef(null),
    description: useRef(null),
    imageUrl: useRef(null),
  };

  useEffect(() => {
    document.title = 'Report an Issue | NammaFix';

    let active = true;
    api
      .get('/health')
      .then((res) => {
        if (active) {
          setCloudinaryEnabled(Boolean(res.data?.data?.cloudinaryEnabled));
        }
      })
      .catch(() => {
        if (active) setCloudinaryEnabled(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview);
    };
  }, [filePreview]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setServerError('');
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateComplaintField(name, value) }));
    }
  };

  const handleCategorySelect = (cat) => {
    setValues((prev) => ({ ...prev, category: cat }));
    setServerError('');
    if (errors.category) {
      setErrors((prev) => ({ ...prev, category: '' }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    if (value || errors[name] || name === 'ward') {
      setErrors((prev) => ({ ...prev, [name]: validateComplaintField(name, value) }));
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (filePreview) {
      URL.revokeObjectURL(filePreview);
      setFilePreview('');
    }
    if (!file) {
      setImageFile(null);
      return;
    }
    setImageFile(file);
    setFilePreview(URL.createObjectURL(file));
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setLocStatus('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setLocStatus('Fetching GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setLocation(coords);
        setLocStatus(`Pin captured: ${coords.lat}, ${coords.lng}`);
        setLocating(false);
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr.code === 1) {
          setLocStatus('Location permission denied. You can still submit using your address and ward.');
        } else {
          setLocStatus('Unable to retrieve location right now. Please enter address and ward.');
        }
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const fieldsToCheck = ['title', 'category', 'ward', 'address', 'description', 'imageUrl'];
    const nextErrors = {};
    let firstInvalidField = null;

    for (const field of fieldsToCheck) {
      const err = validateComplaintField(field, values[field]);
      if (err) {
        nextErrors[field] = err;
        if (!firstInvalidField) firstInvalidField = field;
      }
    }

    setErrors(nextErrors);

    if (firstInvalidField) {
      errorSummaryRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', values.title.trim());
      formData.append('category', values.category);
      formData.append('ward', values.ward);
      formData.append('priority', values.priority);
      formData.append('address', values.address.trim());
      formData.append('description', values.description.trim());
      if (location) {
        formData.append('location', JSON.stringify(location));
      }

      if (cloudinaryEnabled && imageFile) {
        formData.append('image', imageFile);
      } else if (values.imageUrl.trim()) {
        formData.append('imageUrl', values.imageUrl.trim());
      }

      const res = await api.post('/complaints', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      showToast('Complaint submitted successfully.', 'success');
      const createdId = res.data?.data?.complaint?._id;
      if (createdId) {
        navigate(`/citizen/complaints/${createdId}`, {
          replace: true,
          state: { justSubmitted: true },
        });
      } else {
        navigate('/citizen', { replace: true });
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.friendlyMessage ||
        'Unable to submit complaint. Please try again.';
      setServerError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const activePreviewUrl = cloudinaryEnabled ? filePreview : values.imageUrl.trim();
  const showUrlPreview =
    !cloudinaryEnabled && activePreviewUrl && !validateComplaintField('imageUrl', activePreviewUrl);

  return (
    <div className="form-page-container">
      <Link to="/citizen" className="back-link">
        &larr; Back to my complaints
      </Link>

      <div className="page-header">
        <div>
          <p className="eyebrow">New ward notice</p>
          <h1 className="page-title">Report a civic issue</h1>
          <p className="page-subtitle">
            Describe the location clearly so the ward official can inspect and resolve it.
          </p>
        </div>
      </div>

      <div className="editorial-panel">
        <ErrorMessage message={serverError} />

        {Object.values(errors).some(Boolean) && (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            className="error-summary"
            role="alert"
            aria-labelledby="new-complaint-error-summary-title"
          >
            <h2 id="new-complaint-error-summary-title" className="error-summary-title">
              Please fix the following before submitting:
            </h2>
            <ul className="error-summary-list">
              {Object.entries(errors)
                .filter(([, message]) => Boolean(message))
                .map(([field, message]) => (
                  <li key={field}>
                    <button
                      type="button"
                      className="error-summary-link"
                      onClick={() => fieldRefs[field]?.current?.focus()}
                    >
                      {message}
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="complaint-title" className="form-label">
              Issue title <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <span id="title-hint" className="form-hint">
              Plain summary, e.g. &ldquo;Pothole near Silk Board junction service road&rdquo;.
            </span>
            <input
              ref={fieldRefs.title}
              id="complaint-title"
              name="title"
              type="text"
              className="form-control"
              value={values.title}
              onChange={handleChange}
              onBlur={handleBlur}
              maxLength={150}
              required
              aria-required="true"
              aria-invalid={errors.title ? 'true' : 'false'}
              aria-describedby={errors.title ? 'title-hint title-error' : 'title-hint'}
            />
            {errors.title && (
              <p id="title-error" className="field-error">
                Error: {errors.title}
              </p>
            )}
          </div>

          <div className="form-group">
            <span id="category-group-label" className="form-label">
              Category <span className="required-mark" aria-hidden="true">*</span>
            </span>
            <div
              ref={fieldRefs.category}
              tabIndex={-1}
              role="radiogroup"
              aria-labelledby="category-group-label"
              aria-required="true"
              aria-invalid={errors.category ? 'true' : 'false'}
              aria-describedby={errors.category ? 'category-error' : undefined}
              className="category-chips-grid"
            >
              {CATEGORIES.map((cat) => {
                const selected = values.category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`category-chip ${selected ? 'is-selected' : ''}`}
                    onClick={() => handleCategorySelect(cat)}
                  >
                    <span className="category-chip-left">
                      <CategoryIcon category={cat} />
                      <span>{cat}</span>
                    </span>
                    {selected && <span className="category-chip-check">Selected</span>}
                  </button>
                );
              })}
            </div>
            {errors.category && (
              <p id="category-error" className="field-error">
                Error: {errors.category}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="complaint-ward" className="form-label">
              Bangalore ward <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <select
              ref={fieldRefs.ward}
              id="complaint-ward"
              name="ward"
              className="form-control"
              value={values.ward}
              onChange={handleChange}
              onBlur={handleBlur}
              required
              aria-required="true"
              aria-invalid={errors.ward ? 'true' : 'false'}
              aria-describedby={errors.ward ? 'ward-error' : undefined}
            >
              <option value="" disabled>
                Select your ward
              </option>
              {WARDS.map((ward) => (
                <option key={ward} value={ward}>
                  {ward}
                </option>
              ))}
            </select>
            {errors.ward && (
              <p id="ward-error" className="field-error">
                Error: {errors.ward}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="complaint-priority" className="form-label">
              Priority
            </label>
            <select
              id="complaint-priority"
              name="priority"
              className="form-control"
              value={values.priority}
              onChange={handleChange}
            >
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="complaint-address" className="form-label">
              Street address / landmark <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              ref={fieldRefs.address}
              id="complaint-address"
              name="address"
              type="text"
              className="form-control"
              value={values.address}
              onChange={handleChange}
              onBlur={handleBlur}
              autoComplete="street-address"
              maxLength={300}
              required
              aria-required="true"
              aria-invalid={errors.address ? 'true' : 'false'}
              aria-describedby={errors.address ? 'address-error' : undefined}
            />
            {errors.address && (
              <p id="address-error" className="field-error">
                Error: {errors.address}
              </p>
            )}
            <div className="location-row" style={{ marginTop: '0.4rem' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleUseLocation}
                disabled={locating}
              >
                {locating ? 'Getting location...' : 'Use my current location'}
              </button>
              {locStatus && <span className="location-status">{locStatus}</span>}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="complaint-description" className="form-label">
              Detailed description <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <textarea
              ref={fieldRefs.description}
              id="complaint-description"
              name="description"
              className="form-control"
              value={values.description}
              onChange={handleChange}
              onBlur={handleBlur}
              maxLength={2000}
              required
              aria-required="true"
              aria-invalid={errors.description ? 'true' : 'false'}
              aria-describedby={errors.description ? 'description-error' : undefined}
            />
            {errors.description && (
              <p id="description-error" className="field-error">
                Error: {errors.description}
              </p>
            )}
          </div>

          {cloudinaryEnabled ? (
            <div className="form-group">
              <label htmlFor="complaint-image" className="form-label">
                Photo evidence (optional)
              </label>
              <span id="image-hint" className="form-hint">
                JPEG, PNG, WEBP, or GIF up to 5MB.
              </span>
              <input
                id="complaint-image"
                name="image"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="form-control"
                onChange={handleFileChange}
                aria-describedby="image-hint"
              />
              {filePreview && (
                <div className="image-preview-box">
                  <img
                    src={filePreview}
                    alt="Selected complaint preview"
                    className="image-preview-img"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="form-group">
              <div className="notice-banner" style={{ marginBottom: '0.5rem' }}>
                Direct file upload is disabled because Cloudinary credentials are not set. You
                can optionally paste an image URL below.
              </div>
              <label htmlFor="complaint-image-url" className="form-label">
                Image URL (optional)
              </label>
              <span id="image-url-hint" className="form-hint">
                Must start with https:// or http://.
              </span>
              <input
                ref={fieldRefs.imageUrl}
                id="complaint-image-url"
                name="imageUrl"
                type="url"
                className="form-control"
                value={values.imageUrl}
                onChange={handleChange}
                onBlur={handleBlur}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck="false"
                aria-invalid={errors.imageUrl ? 'true' : 'false'}
                aria-describedby={
                  errors.imageUrl ? 'image-url-hint image-url-error' : 'image-url-hint'
                }
              />
              {errors.imageUrl && (
                <p id="image-url-error" className="field-error">
                  Error: {errors.imageUrl}
                </p>
              )}
              {showUrlPreview && (
                <div className="image-preview-box">
                  <img
                    src={activePreviewUrl}
                    alt="Complaint image URL preview"
                    className="image-preview-img"
                  />
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit complaint'}
            </button>
            <Link to="/citizen" className="btn btn-outline">
              Cancel
            </Link>
          </div>
        </form>
      </div>

      <aside className="aside-note" aria-labelledby="what-next-heading">
        <p className="eyebrow">Guidance</p>
        <h2 id="what-next-heading" className="section-heading">
          What happens next
        </h2>
        <ol className="aside-steps">
          <li>
            <strong>Filed as Pending:</strong> Your complaint enters your ward&apos;s public
            queue immediately with a timestamped reference ID.
          </li>
          <li>
            <strong>Assigned to a ward official:</strong> A municipal admin routes the report
            to the engineer or sanitation lead responsible for that ward.
          </li>
          <li>
            <strong>Field updates on your timeline:</strong> Each inspection, repair, or
            rejection adds a permanent remark and lets you rate the completed fix.
          </li>
        </ol>
      </aside>
    </div>
  );
}
