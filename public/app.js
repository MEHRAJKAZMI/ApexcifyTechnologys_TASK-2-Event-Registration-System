const STORAGE_KEY = 'event-registration-ui-token';

const state = {
  token: localStorage.getItem(STORAGE_KEY),
  user: null,
  events: [],
  registrations: [],
  selectedEvent: null,
  toastTimer: null,
};

const elements = {
  currentUserCard: document.getElementById('current-user-card'),
  demoAttendeeButton: document.getElementById('demo-attendee-button'),
  demoOrganizerButton: document.getElementById('demo-organizer-button'),
  eventDetail: document.getElementById('event-detail'),
  eventsGrid: document.getElementById('events-grid'),
  loginForm: document.getElementById('login-form'),
  organizerEventId: document.getElementById('organizer-event-id'),
  organizerForm: document.getElementById('organizer-form'),
  organizerMode: document.getElementById('organizer-mode'),
  organizerPanel: document.getElementById('organizer-panel'),
  organizerReset: document.getElementById('organizer-reset'),
  organizerSubmit: document.getElementById('organizer-submit'),
  logoutButton: document.getElementById('logout-button'),
  refreshEventsButton: document.getElementById('refresh-events-button'),
  registrationCount: document.getElementById('registration-count'),
  registrationForm: document.getElementById('registration-form'),
  registrationNotes: document.getElementById('registration-notes'),
  registrationsList: document.getElementById('registrations-list'),
  registerButton: document.getElementById('register-button'),
  selectedEventMeta: document.getElementById('selected-event-meta'),
  sessionState: document.getElementById('session-state'),
  signupForm: document.getElementById('signup-form'),
  toast: document.getElementById('toast'),
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function toDatetimeLocal(value) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - offset * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function fromDatetimeLocal(value) {
  return new Date(value).toISOString();
}

function setToast(message, type = 'info') {
  clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.remove('hidden', 'is-success', 'is-error');

  if (type === 'success') {
    elements.toast.classList.add('is-success');
  } else if (type === 'error') {
    elements.toast.classList.add('is-error');
  }

  state.toastTimer = window.setTimeout(() => {
    elements.toast.classList.add('hidden');
  }, 3200);
}

function setToken(token) {
  state.token = token;
  localStorage.setItem(STORAGE_KEY, token);
}

function clearToken() {
  state.token = null;
  localStorage.removeItem(STORAGE_KEY);
}

function isOrganizer() {
  return state.user?.role === 'organizer';
}

function getActiveRegistration(eventId) {
  return state.registrations.find(
    (registration) =>
      registration.eventId === eventId && registration.status === 'registered',
  );
}

async function api(path, options = {}) {
  const headers = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  if (state.token && !headers.Authorization) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok) {
    throw new Error(data.error || 'Request failed.');
  }

  return data;
}

function renderSession() {
  const signedIn = Boolean(state.user);
  elements.sessionState.textContent = signedIn
    ? `${state.user.role} session`
    : 'Signed out';

  elements.logoutButton.classList.toggle('hidden', !signedIn);
  elements.loginForm.classList.toggle('hidden', signedIn);
  elements.signupForm.classList.toggle('hidden', signedIn);

  if (!signedIn) {
    elements.currentUserCard.innerHTML = `
      <h3>Not logged in yet</h3>
      <p>
        Use a demo login or create your own profile. Once you are signed in,
        this card will show your role and available actions.
      </p>
    `;
    return;
  }

  const organizerHint = isOrganizer()
    ? 'You can create new events and edit the ones you own.'
    : 'You can browse events, register, and cancel your own bookings.';

  elements.currentUserCard.innerHTML = `
    <h3>${escapeHtml(state.user.name)}</h3>
    <p>${escapeHtml(state.user.email)}</p>
    <div class="tag-row">
      <span class="event-tag">${escapeHtml(state.user.role)}</span>
      <span class="event-tag">${escapeHtml(organizerHint)}</span>
    </div>
  `;
}

function renderEvents() {
  if (state.events.length === 0) {
    elements.eventsGrid.innerHTML = `
      <div class="empty-state">
        <div>
          <h3>No events yet</h3>
          <p>Refresh the page or create one from the organizer studio.</p>
        </div>
      </div>
    `;
    return;
  }

  elements.eventsGrid.innerHTML = state.events
    .map((event) => {
      const selected = state.selectedEvent?.id === event.id;
      const activeRegistration = getActiveRegistration(event.id);
      const canEdit =
        isOrganizer() && state.user?.id === event.organizer.id;

      return `
        <article class="event-card ${selected ? 'is-selected' : ''}">
          <div class="detail-title">
            <div>
              <h3>${escapeHtml(event.title)}</h3>
              <p class="list-copy">${escapeHtml(event.location)}</p>
            </div>
            <span class="event-tag">
              ${escapeHtml(`${event.seatsRemaining} seats left`)}
            </span>
          </div>

          <div class="event-meta">
            <span>${escapeHtml(formatDate(event.startsAt))}</span>
            <span>${escapeHtml(
              `${event.registrationCount}/${event.capacity} registered`,
            )}</span>
            <span>${escapeHtml(`Organizer: ${event.organizer.name}`)}</span>
          </div>

          <div class="event-actions">
            <button
              class="secondary-button"
              data-action="view-event"
              data-event-id="${event.id}"
              type="button"
            >
              View details
            </button>
            ${
              activeRegistration
                ? '<span class="event-tag tag-success">Registered</span>'
                : ''
            }
            ${
              canEdit
                ? `
                  <button
                    class="ghost-button"
                    data-action="edit-event"
                    data-event-id="${event.id}"
                    type="button"
                  >
                    Edit
                  </button>
                `
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');
}

function renderSelectedEvent() {
  if (!state.selectedEvent) {
    elements.selectedEventMeta.textContent = 'No event selected';
    elements.eventDetail.innerHTML = `
      <div class="empty-state">
        <div>
          <h3>Select an event</h3>
          <p>Click any event card to load its detail panel here.</p>
        </div>
      </div>
    `;
    elements.registrationForm.classList.add('hidden');
    return;
  }

  const event = state.selectedEvent;
  const activeRegistration = getActiveRegistration(event.id);
  const canEdit = isOrganizer() && state.user?.id === event.organizer.id;

  elements.selectedEventMeta.textContent = `${event.seatsRemaining} seats left`;
  elements.eventDetail.innerHTML = `
    <div class="detail-title">
      <div>
        <p class="panel-kicker">Event detail</p>
        <h3>${escapeHtml(event.title)}</h3>
      </div>
      <span class="event-tag">${escapeHtml(event.location)}</span>
    </div>

    <p class="detail-meta">${escapeHtml(event.description)}</p>

    <div class="metric-row">
      <span class="metric-chip">${escapeHtml(formatDate(event.startsAt))}</span>
      <span class="metric-chip">${escapeHtml(formatDate(event.endsAt))}</span>
      <span class="metric-chip">${escapeHtml(
        `${event.registrationCount} registered`,
      )}</span>
      <span class="metric-chip">${escapeHtml(
        `Organizer: ${event.organizer.name}`,
      )}</span>
    </div>

    <div class="detail-actions">
      ${
        canEdit
          ? `
            <button
              class="secondary-button"
              data-action="edit-selected-event"
              type="button"
            >
              Edit in organizer studio
            </button>
          `
          : ''
      }
      ${
        activeRegistration
          ? '<span class="event-tag tag-success">You are already registered</span>'
          : ''
      }
    </div>
  `;

  elements.registrationForm.classList.remove('hidden');
  elements.registrationNotes.disabled = !state.user || Boolean(activeRegistration);

  if (!state.user) {
    elements.registerButton.disabled = true;
    elements.registerButton.textContent = 'Log in to register';
  } else if (activeRegistration) {
    elements.registerButton.disabled = true;
    elements.registerButton.textContent = 'Already registered';
  } else {
    elements.registerButton.disabled = false;
    elements.registerButton.textContent = 'Register';
  }
}

function renderRegistrations() {
  const count = state.registrations.length;
  elements.registrationCount.textContent = `${count} item${count === 1 ? '' : 's'}`;

  if (!state.user) {
    elements.registrationsList.innerHTML = `
      <div class="empty-state">
        <div>
          <h3>Sign in to manage registrations</h3>
          <p>Your personal booking list will appear here after login.</p>
        </div>
      </div>
    `;
    return;
  }

  if (count === 0) {
    elements.registrationsList.innerHTML = `
      <div class="empty-state">
        <div>
          <h3>No registrations yet</h3>
          <p>Pick an event from the list and register to see it here.</p>
        </div>
      </div>
    `;
    return;
  }

  elements.registrationsList.innerHTML = state.registrations
    .map((registration) => {
      const isActive = registration.status === 'registered';

      return `
        <article class="registration-card">
          <div class="registration-header">
            <div>
              <h3>${escapeHtml(registration.event.title)}</h3>
              <p class="list-copy">${escapeHtml(
                `${registration.event.location} - ${formatDate(
                  registration.event.startsAt,
                )}`,
              )}</p>
            </div>
            <span class="event-tag ${isActive ? 'tag-success' : 'tag-warning'}">
              ${escapeHtml(registration.status)}
            </span>
          </div>

          ${
            registration.notes
              ? `<p class="list-copy">Notes: ${escapeHtml(registration.notes)}</p>`
              : '<p class="list-copy">No notes were added for this registration.</p>'
          }

          <div class="event-actions">
            ${
              isActive
                ? `
                  <button
                    class="secondary-button"
                    data-action="cancel-registration"
                    data-registration-id="${registration.id}"
                    type="button"
                  >
                    Cancel registration
                  </button>
                `
                : '<span class="event-tag tag-warning">Cancelled</span>'
            }
          </div>
        </article>
      `;
    })
    .join('');
}

function updateOrganizerMode() {
  const editing = Boolean(elements.organizerEventId.value);
  elements.organizerMode.textContent = editing ? 'Edit mode' : 'Create mode';
  elements.organizerSubmit.textContent = editing ? 'Update Event' : 'Save Event';
}

function clearOrganizerForm() {
  elements.organizerForm.reset();
  elements.organizerEventId.value = '';
  updateOrganizerMode();
}

function renderOrganizerPanel() {
  const visible = isOrganizer();
  elements.organizerPanel.classList.toggle('hidden', !visible);

  if (!visible) {
    clearOrganizerForm();
  }

  updateOrganizerMode();
}

function populateOrganizerForm(event) {
  elements.organizerEventId.value = String(event.id);
  document.getElementById('organizer-title').value = event.title;
  document.getElementById('organizer-description').value = event.description;
  document.getElementById('organizer-location').value = event.location;
  document.getElementById('organizer-capacity').value = event.capacity;
  document.getElementById('organizer-starts-at').value = toDatetimeLocal(
    event.startsAt,
  );
  document.getElementById('organizer-ends-at').value = toDatetimeLocal(
    event.endsAt,
  );
  updateOrganizerMode();
  elements.organizerPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function selectEvent(eventId) {
  const data = await api(`/api/events/${eventId}`);
  state.selectedEvent = data.event;
  renderEvents();
  renderSelectedEvent();
}

async function refreshRegistrations() {
  if (!state.user) {
    state.registrations = [];
    renderRegistrations();
    renderSelectedEvent();
    return;
  }

  const data = await api('/api/registrations');
  state.registrations = data.registrations;
  renderRegistrations();
  renderSelectedEvent();
}

async function refreshEvents({ preserveSelection = true } = {}) {
  const previousSelectionId = preserveSelection ? state.selectedEvent?.id : null;
  const data = await api('/api/events');
  state.events = data.events;
  renderEvents();

  const fallbackEventId = previousSelectionId && state.events.some(
    (event) => event.id === previousSelectionId,
  )
    ? previousSelectionId
    : state.events[0]?.id;

  if (fallbackEventId) {
    await selectEvent(fallbackEventId);
  } else {
    state.selectedEvent = null;
    renderSelectedEvent();
  }
}

async function hydrateSession() {
  if (!state.token) {
    state.user = null;
    state.registrations = [];
    renderSession();
    renderRegistrations();
    renderSelectedEvent();
    renderOrganizerPanel();
    return;
  }

  try {
    const data = await api('/api/auth/me');
    state.user = data.user;
    renderSession();
    renderOrganizerPanel();
    await refreshRegistrations();
  } catch (_error) {
    clearToken();
    state.user = null;
    state.registrations = [];
    renderSession();
    renderRegistrations();
    renderSelectedEvent();
    renderOrganizerPanel();
    setToast('Your session expired, so you were signed out.', 'error');
  }
}

async function loginWithCredentials(email, password, message) {
  const data = await api('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });

  setToken(data.token);
  state.user = data.user;
  renderSession();
  renderOrganizerPanel();
  await refreshRegistrations();
  await refreshEvents();
  setToast(message, 'success');
}

async function handleSignup(event) {
  event.preventDefault();

  const formData = new FormData(elements.signupForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const data = await api('/api/auth/register', {
      method: 'POST',
      body: payload,
    });
    setToken(data.token);
    state.user = data.user;
    renderSession();
    renderOrganizerPanel();
    await refreshRegistrations();
    await refreshEvents();
    elements.signupForm.reset();
    setToast('Account created and signed in.', 'success');
  } catch (error) {
    setToast(error.message, 'error');
  }
}

async function handleLogin(event) {
  event.preventDefault();

  const formData = new FormData(elements.loginForm);
  const email = formData.get('email');
  const password = formData.get('password');

  try {
    await loginWithCredentials(email, password, 'Logged in successfully.');
    elements.loginForm.reset();
  } catch (error) {
    setToast(error.message, 'error');
  }
}

async function handleLogout() {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch (_error) {
  }

  clearToken();
  state.user = null;
  state.registrations = [];
  renderSession();
  renderRegistrations();
  renderSelectedEvent();
  renderOrganizerPanel();
  setToast('You have been logged out.', 'success');
}

async function handleRegistrationSubmit(event) {
  event.preventDefault();

  if (!state.selectedEvent) {
    setToast('Select an event first.', 'error');
    return;
  }

  if (!state.user) {
    setToast('Log in before registering.', 'error');
    return;
  }

  try {
    await api(`/api/events/${state.selectedEvent.id}/register`, {
      method: 'POST',
      body: { notes: elements.registrationNotes.value },
    });
    elements.registrationForm.reset();
    await refreshRegistrations();
    await refreshEvents();
    setToast('Registration submitted.', 'success');
  } catch (error) {
    setToast(error.message, 'error');
  }
}

async function handleEventAction(event) {
  const button = event.target.closest('button[data-action]');

  if (!button) {
    return;
  }

  const eventId = Number(button.dataset.eventId);

  try {
    if (button.dataset.action === 'view-event') {
      await selectEvent(eventId);
      return;
    }

    if (button.dataset.action === 'edit-event') {
      await selectEvent(eventId);
      populateOrganizerForm(state.selectedEvent);
    }
  } catch (error) {
    setToast(error.message, 'error');
  }
}

async function handleDetailAction(event) {
  const button = event.target.closest('button[data-action]');

  if (!button || button.dataset.action !== 'edit-selected-event') {
    return;
  }

  populateOrganizerForm(state.selectedEvent);
}

async function handleRegistrationAction(event) {
  const button = event.target.closest('button[data-action]');

  if (!button || button.dataset.action !== 'cancel-registration') {
    return;
  }

  try {
    await api(`/api/registrations/${button.dataset.registrationId}`, {
      method: 'DELETE',
    });
    await refreshRegistrations();
    await refreshEvents();
    setToast('Registration cancelled.', 'success');
  } catch (error) {
    setToast(error.message, 'error');
  }
}

async function handleOrganizerSubmit(event) {
  event.preventDefault();

  const eventId = elements.organizerEventId.value;
  const payload = {
    title: document.getElementById('organizer-title').value,
    description: document.getElementById('organizer-description').value,
    location: document.getElementById('organizer-location').value,
    capacity: Number(document.getElementById('organizer-capacity').value),
    startsAt: fromDatetimeLocal(
      document.getElementById('organizer-starts-at').value,
    ),
    endsAt: fromDatetimeLocal(document.getElementById('organizer-ends-at').value),
  };

  try {
    if (eventId) {
      await api(`/api/events/${eventId}`, {
        method: 'PATCH',
        body: payload,
      });
      setToast('Event updated.', 'success');
    } else {
      await api('/api/events', {
        method: 'POST',
        body: payload,
      });
      setToast('Event created.', 'success');
    }

    clearOrganizerForm();
    await refreshEvents({ preserveSelection: false });
  } catch (error) {
    setToast(error.message, 'error');
  }
}

async function init() {
  elements.loginForm.addEventListener('submit', handleLogin);
  elements.signupForm.addEventListener('submit', handleSignup);
  elements.logoutButton.addEventListener('click', handleLogout);
  elements.registrationForm.addEventListener('submit', handleRegistrationSubmit);
  elements.refreshEventsButton.addEventListener('click', async () => {
    try {
      await refreshEvents();
      setToast('Event list refreshed.', 'success');
    } catch (error) {
      setToast(error.message, 'error');
    }
  });
  elements.eventsGrid.addEventListener('click', handleEventAction);
  elements.eventDetail.addEventListener('click', handleDetailAction);
  elements.registrationsList.addEventListener('click', handleRegistrationAction);
  elements.organizerForm.addEventListener('submit', handleOrganizerSubmit);
  elements.organizerReset.addEventListener('click', clearOrganizerForm);

  elements.demoAttendeeButton.addEventListener('click', async () => {
    try {
      await loginWithCredentials(
        'attendee@example.com',
        'Attendee123!',
        'Signed in as the demo attendee.',
      );
    } catch (error) {
      setToast(error.message, 'error');
    }
  });

  elements.demoOrganizerButton.addEventListener('click', async () => {
    try {
      await loginWithCredentials(
        'organizer@example.com',
        'Organizer123!',
        'Signed in as the demo organizer.',
      );
    } catch (error) {
      setToast(error.message, 'error');
    }
  });

  renderSession();
  renderOrganizerPanel();
  renderRegistrations();
  renderSelectedEvent();

  try {
    await refreshEvents({ preserveSelection: false });
    await hydrateSession();
  } catch (error) {
    setToast(error.message, 'error');
  }
}

void init();
