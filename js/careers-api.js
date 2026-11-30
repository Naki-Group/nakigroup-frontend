/**
 * Naki Group - Careers & Job Application Client Script
 * Connects frontend/careers.html to backend API (http://localhost:5000/api)
 */

(function () {
  'use strict';

  // Auto-detect localhost vs production vs external/workers preview
  const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const isMainDomain = window.location.hostname === 'nakigroup.com' || window.location.hostname === 'www.nakigroup.com';
  const API_BASE_URL = isLocal ? 'http://localhost:5000/api' : (isMainDomain ? '/api' : 'https://nakigroup.com/api');
  let cachedJobs = [];

  // DOM Elements
  const jobsContainer = document.getElementById('jobs-container');
  const positionSelect = document.getElementById('applied-position');
  const applyForm = document.getElementById('quick-apply-form');
  const cvFileInput = document.getElementById('apply-cv');
  const cvFileLabel = document.getElementById('apply-cv-label');
  const applyAlert = document.getElementById('apply-alert');
  const submitBtn = document.getElementById('btn-submit-apply');

  // Initialize on document ready
  document.addEventListener('DOMContentLoaded', function () {
    if (document.getElementById('job-detail-container')) {
      loadJobDetail();
      return;
    }
    loadJobs();
    setupFileInput();
    setupFormSubmission();
  });

  /**
   * Fetch open jobs from backend API and render
   */
  async function loadJobs() {
    if (!jobsContainer) return;

    // Show loading skeleton / spinner
    jobsContainer.innerHTML = `
      <div class="text-center py-5 text-muted">
        <i class="fa fa-spinner fa-spin fa-2x mb-3" style="color: #0f2b5c;"></i>
        <p>Loading current openings from Naki Group database...</p>
      </div>
    `;

    try {
      const response = await fetch(`${API_BASE_URL}/jobs`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      if (result.success && Array.isArray(result.data)) {
        cachedJobs = result.data;
        renderJobs(cachedJobs);
        populatePositionDropdown(cachedJobs);

        // If redirected from job-detail.html?id=... via Apply Now (?apply=<id>)
        const applyParam = new URLSearchParams(window.location.search).get('apply');
        if (applyParam) {
          window.selectJobForApply(applyParam, '');
        }
      } else {
        renderNoJobs();
      }
    } catch (err) {
      console.warn('Could not load jobs from Backend API:', err);
      renderApiError();
    }
  }

  /**
   * Render job list cards
   */
  function renderJobs(jobs) {
    if (jobs.length === 0) {
      renderNoJobs();
      return;
    }

    let html = '';
    jobs.forEach(function (job, index) {
      const delay = 100 + (index * 50);
      const dept = escapeHtml(job.department || 'General');
      const loc = escapeHtml(job.location || 'Phnom Penh');
      const type = escapeHtml(job.job_type || 'Full-Time');
      const title = escapeHtml(job.title);

      html += `
        <div class="job-card" data-aos="fade-up" data-aos-delay="${delay}">
          <div class="job-info">
            <h3 class="job-title">
              <a href="job-detail.html?id=${job.id}" style="color: inherit; text-decoration: none;">${title}</a>
            </h3>
            <div class="job-badges">
              <span class="job-badge"><i class="fa fa-briefcase"></i> ${dept}</span>
              <span class="job-badge"><i class="fa fa-map-marker"></i> ${loc}</span>
              <span class="job-badge badge-type"><i class="fa fa-clock-o"></i> ${type}</span>
            </div>
          </div>
          <div class="job-action">
            <a href="job-detail.html?id=${job.id}" class="btn btn-job-details">View Details</a>
            <a href="#quick-apply" class="btn btn-primary text-white" onclick="selectJobForApply(${job.id}, '${escapeQuote(title)}')">Apply Now</a>
          </div>
        </div>
      `;
    });

    jobsContainer.innerHTML = html;
  }

  function renderNoJobs() {
    jobsContainer.innerHTML = `
      <div class="text-center py-5 bg-white rounded p-4 border text-muted">
        <i class="fa fa-folder-open-o fa-2x mb-2 text-warning"></i>
        <h5>No Open Positions Currently</h5>
        <p class="mb-0">Please check back soon or submit a spontaneous application below.</p>
      </div>
    `;
    populatePositionDropdown([]);
  }

  function renderApiError() {
    jobsContainer.innerHTML = `
      <div class="text-center py-4 bg-light rounded p-4 border text-muted">
        <i class="fa fa-exclamation-circle text-warning fa-2x mb-2"></i>
        <h5>Connecting to Recruitment Server...</h5>
        <p class="small mb-3">If the server is currently starting up, you can still apply directly using the form below or contact our HR team.</p>
        <button class="btn btn-sm btn-outline-primary" onclick="window.location.reload()"><i class="fa fa-refresh mr-1"></i> Retry</button>
      </div>
    `;
    // Populate dropdown with fallback
    if (positionSelect) {
      positionSelect.innerHTML = `
        <option value="">-- Select a Position --</option>
        <option value="Senior Property Development Manager">Senior Property Development Manager</option>
        <option value="Luxury Hospitality Operations Supervisor">Luxury Hospitality Operations Supervisor</option>
        <option value="Marketing & Brand Communications Executive">Marketing & Brand Communications Executive</option>
        <option value="Other">Other / Spontaneous Application</option>
      `;
    }
  }

  /**
   * Populate dropdown in the apply form
   */
  function populatePositionDropdown(jobs) {
    if (!positionSelect) return;

    let options = '<option value="">-- Select a Position --</option>';
    jobs.forEach(function (job) {
      options += `<option value="${job.id}">${escapeHtml(job.title)} (${escapeHtml(job.department)})</option>`;
    });
    options += '<option value="">Other / Spontaneous Application</option>';
    positionSelect.innerHTML = options;
  }

  /**
   * Format raw job text into clean headings & bullet points (JobNet style)
   */
  function formatJobText(rawText) {
    if (!rawText) return '';
    // Normalize inline " - " bullets or Roman numeral sections into separate lines
    const normalized = String(rawText)
      .replace(/\r\n/g, '\n')
      .replace(/\s+(?=[IVX]+\.\s+[A-Z])/g, '\n')
      .replace(/:\s+-\s+/g, ':\n- ')
      .replace(/\.\s+-\s+/g, '.\n- ')
      .replace(/\s+-\s+(?=[A-Z])/g, '\n- ');

    const lines = normalized.split('\n');
    let html = '';
    let inList = false;

    lines.forEach(function (line) {
      const trimmed = line.trim();
      if (!trimmed) return;

      if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
        if (!inList) {
          html += '<ul class="jobnet-bullet-list">';
          inList = true;
        }
        html += '<li>' + escapeHtml(trimmed.slice(2).trim()) + '</li>';
      } else {
        if (inList) {
          html += '</ul>';
          inList = false;
        }
        // Treat short lines ending with ":" or starting with Roman numerals as subheadings
        const isSubheading = trimmed.endsWith(':') || /^[IVX]+\.\s+/.test(trimmed);
        if (isSubheading && trimmed.length < 120) {
          html += '<h6 class="jobnet-subheading">' + escapeHtml(trimmed) + '</h6>';
        } else {
          html += '<p class="jobnet-paragraph">' + escapeHtml(trimmed) + '</p>';
        }
      }
    });

    if (inList) html += '</ul>';
    return html;
  }

  /**
   * Load and render dedicated Job Detail Page (job-detail.html?id=...)
   */
  async function loadJobDetail() {
    const jobId = new URLSearchParams(window.location.search).get('id');
    const mainCol = document.getElementById('jobDetailMainContent');
    if (!jobId) {
      if (mainCol) {
        mainCol.innerHTML = `
          <div class="jobnet-section-box text-center py-5">
            <h5 class="text-muted mb-3">Job position not specified.</h5>
            <a href="careers.html" class="btn btn-primary text-white">Back to Careers</a>
          </div>
        `;
      }
      return;
    }

    try {
      let job = null;
      const res = await fetch(`${API_BASE_URL}/jobs/${encodeURIComponent(jobId)}`);
      if (res.ok) {
        const result = await res.json();
        job = result.data || result;
      }

      // Fallback: fetch all jobs and match by ID
      if (!job || !job.id) {
        const listRes = await fetch(`${API_BASE_URL}/jobs`);
        if (listRes.ok) {
          const listResult = await listRes.json();
          if (listResult.success && Array.isArray(listResult.data)) {
            job = listResult.data.find(function (j) { return j.id == jobId; });
          }
        }
      }

      if (!job || !job.id) {
        throw new Error('Job not found');
      }

      renderJobDetailPage(job);
    } catch (err) {
      console.error('Error loading job detail:', err);
      document.getElementById('jobDetailTitle').textContent = 'Position Not Found';
      if (mainCol) {
        mainCol.innerHTML = `
          <div class="jobnet-section-box text-center py-5">
            <i class="fa fa-exclamation-circle fa-2x text-warning mb-3"></i>
            <h5>Unable to Load Job Details</h5>
            <p class="text-muted mb-4">This position may have been closed or removed.</p>
            <a href="careers.html" class="btn btn-primary text-white">View All Open Positions</a>
          </div>
        `;
      }
    }
  }

  /**
   * Populate the dedicated Job Detail Page (JobNet style)
   */
  function renderJobDetailPage(job) {
    const title = job.title || 'Position';
    const dept = job.department || 'General';
    const loc = job.location || 'Phnom Penh, Cambodia';
    const type = job.job_type || job.type || 'Full-Time';

    document.title = title + ' – Naki Group';
    document.getElementById('jobDetailTitle').textContent = title;
    document.getElementById('jobDetailMeta').innerHTML = `
      <span><i class="fa fa-briefcase"></i> ${escapeHtml(dept)}</span>
      <span><i class="fa fa-map-marker"></i> ${escapeHtml(loc)}</span>
      <span><i class="fa fa-clock-o"></i> ${escapeHtml(type)}</span>
    `;

    // Main content sections
    let sectionsHtml = '';
    if (job.description) {
      sectionsHtml += `
        <div class="jobnet-section-box">
          <h5 class="jobnet-section-heading"><i class="fa fa-file-text-o"></i> Job Description</h5>
          ${formatJobText(job.description)}
        </div>
      `;
    }
    if (job.responsibilities) {
      sectionsHtml += `
        <div class="jobnet-section-box">
          <h5 class="jobnet-section-heading"><i class="fa fa-tasks"></i> Key Responsibilities</h5>
          ${formatJobText(job.responsibilities)}
        </div>
      `;
    }
    if (job.requirements) {
      sectionsHtml += `
        <div class="jobnet-section-box">
          <h5 class="jobnet-section-heading"><i class="fa fa-check-square-o"></i> Job Requirements</h5>
          ${formatJobText(job.requirements)}
        </div>
      `;
    }
    if (job.benefits) {
      sectionsHtml += `
        <div class="jobnet-section-box">
          <h5 class="jobnet-section-heading"><i class="fa fa-gift"></i> Benefits &amp; Perks</h5>
          ${formatJobText(job.benefits)}
        </div>
      `;
    }
    document.getElementById('jobDetailMainContent').innerHTML = sectionsHtml;

    // Overview sidebar
    const postedDate = job.created_at ? new Date(job.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Open';
    document.getElementById('jobDetailOverviewList').innerHTML = `
      <li>
        <i class="fa fa-building-o"></i>
        <div>
          <span class="jobnet-overview-label">Company</span>
          <span class="jobnet-overview-value">Naki Group</span>
        </div>
      </li>
      <li>
        <i class="fa fa-briefcase"></i>
        <div>
          <span class="jobnet-overview-label">Department</span>
          <span class="jobnet-overview-value">${escapeHtml(dept)}</span>
        </div>
      </li>
      <li>
        <i class="fa fa-clock-o"></i>
        <div>
          <span class="jobnet-overview-label">Employment Type</span>
          <span class="jobnet-overview-value">${escapeHtml(type)}</span>
        </div>
      </li>
      <li>
        <i class="fa fa-map-marker"></i>
        <div>
          <span class="jobnet-overview-label">Location</span>
          <span class="jobnet-overview-value">${escapeHtml(loc)}</span>
        </div>
      </li>
      <li>
        <i class="fa fa-calendar"></i>
        <div>
          <span class="jobnet-overview-label">Posted Date</span>
          <span class="jobnet-overview-value">${escapeHtml(postedDate)}</span>
        </div>
      </li>
    `;

    const applyUrl = `careers.html?apply=${encodeURIComponent(job.id)}#quick-apply`;
    const headerApply = document.getElementById('jobDetailHeaderApply');
    const sidebarApply = document.getElementById('jobDetailSidebarApply');
    if (headerApply) headerApply.setAttribute('href', applyUrl);
    if (sidebarApply) sidebarApply.setAttribute('href', applyUrl);
  }

  /**
   * Helper called by "Apply Now" button on job card
   */
  window.selectJobForApply = function (jobId, jobTitle) {
    if (!positionSelect) return;

    // Try finding option by value (jobId)
    let found = false;
    for (let i = 0; i < positionSelect.options.length; i++) {
      if (positionSelect.options[i].value == jobId) {
        positionSelect.selectedIndex = i;
        found = true;
        break;
      }
    }

    // Smooth scroll to form
    const applySection = document.getElementById('quick-apply');
    if (applySection) {
      applySection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  /**
   * File input change handler (displays chosen filename)
   */
  function setupFileInput() {
    if (!cvFileInput || !cvFileLabel) return;

    cvFileInput.addEventListener('change', function () {
      if (this.files && this.files.length > 0) {
        const file = this.files[0];
        // Validate size (5MB max)
        if (file.size > 5 * 1024 * 1024) {
          showAlert('File size exceeds 5MB limit. Please upload a smaller file.', 'danger');
          this.value = '';
          cvFileLabel.textContent = 'Choose CV file (PDF or DOCX)...';
          return;
        }
        cvFileLabel.textContent = file.name;
      } else {
        cvFileLabel.textContent = 'Choose CV file (PDF or DOCX)...';
      }
    });
  }

  /**
   * Quick Apply Form Submission
   */
  function setupFormSubmission() {
    if (!applyForm) return;

    applyForm.addEventListener('submit', async function (e) {
      e.preventDefault();

      const fullName = document.getElementById('apply-name').value.trim();
      const phone = document.getElementById('apply-phone').value.trim();
      const email = document.getElementById('apply-email').value.trim();
      const jobId = positionSelect ? positionSelect.value : '';
      const coverLetter = document.getElementById('apply-message') ? document.getElementById('apply-message').value.trim() : '';
      const cvFile = cvFileInput ? cvFileInput.files[0] : null;

      if (!fullName || !phone || !email) {
        showAlert('Please fill in all required fields (Name, Phone, Email).', 'warning');
        return;
      }

      if (!cvFile) {
        showAlert('Please choose your CV file (.pdf, .doc, or .docx) to upload.', 'warning');
        return;
      }

      // Prepare FormData
      const formData = new FormData();
      formData.append('full_name', fullName);
      formData.append('phone', phone);
      formData.append('email', email);
      if (jobId) {
        formData.append('job_id', jobId);
      }
      if (coverLetter) {
        formData.append('cover_letter', coverLetter);
      }
      formData.append('cv', cvFile);

      // Disable button & show spinner
      setSubmittingState(true);
      hideAlert();

      try {
        const response = await fetch(`${API_BASE_URL}/applications`, {
          method: 'POST',
          body: formData,
        });

        const result = await response.json();

        if (response.ok && result.success) {
          showAlert(
            '<strong>Application Submitted Successfully!</strong><br>Thank you, ' +
              escapeHtml(fullName) +
              '. Our HR team has received your application and will review your CV.',
            'success'
          );
          applyForm.reset();
          if (cvFileLabel) {
            cvFileLabel.textContent = 'Choose CV file (PDF or DOCX)...';
          }
        } else {
          showAlert(result.message || 'Failed to submit application. Please check your inputs.', 'danger');
        }
      } catch (err) {
        console.error('Submission error:', err);
        showAlert(
          'Network error: Unable to connect to server. Please try again or email your CV directly to <a href="mailto:hr@nakigroup.com" class="alert-link">hr@nakigroup.com</a>.',
          'danger'
        );
      } finally {
        setSubmittingState(false);
      }
    });
  }

  function setSubmittingState(isSubmitting) {
    if (!submitBtn) return;
    const textSpan = submitBtn.querySelector('.btn-text');
    const spinSpan = submitBtn.querySelector('.btn-spinner');

    if (isSubmitting) {
      submitBtn.disabled = true;
      if (textSpan) textSpan.style.display = 'none';
      if (spinSpan) spinSpan.style.display = 'inline-block';
    } else {
      submitBtn.disabled = false;
      if (textSpan) textSpan.style.display = 'inline-block';
      if (spinSpan) spinSpan.style.display = 'none';
    }
  }

  function showAlert(messageHtml, type) {
    if (!applyAlert) return;
    applyAlert.className = `alert alert-${type} alert-dismissible fade show`;
    applyAlert.innerHTML = `
      ${messageHtml}
      <button type="button" class="close" data-dismiss="alert" aria-label="Close">
        <span aria-hidden="true">&times;</span>
      </button>
    `;
    applyAlert.style.display = 'block';
    applyAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideAlert() {
    if (!applyAlert) return;
    applyAlert.style.display = 'none';
    applyAlert.innerHTML = '';
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function escapeQuote(str) {
    if (!str) return '';
    return str.replace(/'/g, "\\'");
  }
})();

