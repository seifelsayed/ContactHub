/**
 * ContactHub - Smart Contact Manager
 * Handles contact CRUD, search, favorites, validation, and localStorage persistence.
 */
(function () {
  'use strict';

  /* storage and state */
  var STORAGE_KEY = 'contacthub_contacts';
  var MAX_PHOTO_SIZE = 200 * 1024; // 200 KB

  var contacts = [];
  var currentPhotoData = '';
  var editingId = null;

  /* dom refs */
  var contactsListEl = document.getElementById('contactsList');
  var favoritesListEl = document.getElementById('favoritesList');
  var searchInputEl = document.getElementById('searchInput');
  var contactsCountTextEl = document.getElementById('contactsCountText');

  var btnOpenAddEl = document.getElementById('btnOpenAdd');
  var contactFormEl = document.getElementById('contactForm');
  var contactModalEl = document.getElementById('contactModal');
  var contactModalLabelEl = document.getElementById('contactModalLabel');
  var btnSaveContactEl = document.getElementById('btnSaveContact');

  var contactIdEl = document.getElementById('contactId');
  var fullNameEl = document.getElementById('fullName');
  var phoneNumberEl = document.getElementById('phoneNumber');
  var emailAddressEl = document.getElementById('emailAddress');
  var addressEl = document.getElementById('address');
  var groupEl = document.getElementById('group');
  var notesEl = document.getElementById('notes');
  var isFavoriteEl = document.getElementById('isFavorite');

  var photoInputEl = document.getElementById('photoInput');
  var btnChangePhotoEl = document.getElementById('btnChangePhoto');
  var avatarPreviewEl = document.getElementById('avatarPreview');
  var avatarPreviewImgEl = document.getElementById('avatarPreviewImg');

  /* bootstrap modal instance */
  var contactModal = new bootstrap.Modal(contactModalEl);

  /* storage */
  function loadContacts() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveContacts() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  }

  /* helpers */
  function generateId() {
    return 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizePhone(phone) {
    return String(phone || '').trim().replace(/[\s\-()]/g, '');
  }

  function getTelHref(phone) {
    return 'tel:' + normalizePhone(phone);
  }

  function isValidEgyptianPhone(phone) {
    var p = normalizePhone(phone);
    var localPattern = /^01[0125][0-9]{8}$/;
    var intlPattern = /^\+201[0125][0-9]{8}$/;
    var intlNoPlusPattern = /^201[0125][0-9]{8}$/;
    return localPattern.test(p) || intlPattern.test(p) || intlNoPlusPattern.test(p);
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function getInitials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  var avatarColors = [
    ['#7c3aed', '#5b5cf6'],
    ['#3b82f6', '#2563eb'],
    ['#10b981', '#059669'],
    ['#f59e0b', '#d97706'],
    ['#ef4444', '#dc2626'],
    ['#ec4899', '#db2777'],
    ['#06b6d4', '#0891b2'],
    ['#8b5cf6', '#7c3aed']
  ];

  function getAvatarGradient(name) {
    var str = String(name || 'A');
    var hash = 0;
    for (var i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    var index = Math.abs(hash) % avatarColors.length;
    var pair = avatarColors[index];
    return 'linear-gradient(135deg, ' + pair[0] + ' 0%, ' + pair[1] + ' 100%)';
  }

  function getGroupClass(group) {
    var g = String(group || '').toLowerCase();
    if (g === 'family') return 'group-family';
    if (g === 'friends') return 'group-friends';
    if (g === 'work') return 'group-work';
    if (g === 'school') return 'group-school';
    if (g === 'other') return 'group-other';
    return 'group-default';
  }

  function showToast(icon, title) {
    Swal.fire({
      icon: icon,
      title: title,
      showConfirmButton: false,
      timer: 1400,
      timerProgressBar: true
    });
  }

  function showError(title, text) {
    Swal.fire({
      icon: 'error',
      title: title,
      text: text,
      confirmButtonColor: '#7c3aed'
    });
  }

  /* validation */
  function clearErrors() {
    var errorEls = contactFormEl.querySelectorAll('.field-error');
    for (var i = 0; i < errorEls.length; i++) {
      errorEls[i].textContent = '';
    }
    var inputEls = contactFormEl.querySelectorAll('.form-control-custom');
    for (var j = 0; j < inputEls.length; j++) {
      inputEls[j].classList.remove('has-error');
    }
  }

  function showFieldError(fieldId, message) {
    var errorEl = document.getElementById('error-' + fieldId);
    var inputEl = document.getElementById(fieldId);
    if (errorEl) errorEl.textContent = message;
    if (inputEl) inputEl.classList.add('has-error');
  }

  function clearFieldError(fieldId) {
    var errorEl = document.getElementById('error-' + fieldId);
    var inputEl = document.getElementById(fieldId);
    if (errorEl) errorEl.textContent = '';
    if (inputEl) inputEl.classList.remove('has-error');
  }

  function validateForm() {
    clearErrors();
    var isValid = true;

    var name = fullNameEl.value.trim();
    var phone = phoneNumberEl.value.trim();
    var email = emailAddressEl.value.trim();

    if (!name) {
      showFieldError('fullName', 'Full name is required.');
      isValid = false;
    } else if (name.length < 2) {
      showFieldError('fullName', 'Name must be at least 2 characters.');
      isValid = false;
    }

    if (!phone) {
      showFieldError('phoneNumber', 'Phone number is required.');
      isValid = false;
    } else if (!isValidEgyptianPhone(phone)) {
      showFieldError('phoneNumber', 'Enter a valid Egyptian mobile number (e.g., 01012345678 or +201012345678).');
      isValid = false;
    } else {
      var normalizedNew = normalizePhone(phone);
      var duplicate = contacts.some(function (c) {
        if (editingId && c.id === editingId) return false;
        return normalizePhone(c.phone) === normalizedNew;
      });
      if (duplicate) {
        showFieldError('phoneNumber', 'This phone number already exists in your contacts.');
        isValid = false;
      }
    }

    if (email && !isValidEmail(email)) {
      showFieldError('emailAddress', 'Please enter a valid email address.');
      isValid = false;
    }

    return isValid;
  }

  function attachFieldListeners() {
    fullNameEl.addEventListener('input', function () { clearFieldError('fullName'); });
    phoneNumberEl.addEventListener('input', function () { clearFieldError('phoneNumber'); });
    emailAddressEl.addEventListener('input', function () { clearFieldError('emailAddress'); });
  }

  /* rendering */
  function getFilteredContacts() {
    var query = searchInputEl.value.trim().toLowerCase();
    if (!query) return contacts.slice();

    return contacts.filter(function (c) {
      var name = String(c.name || '').toLowerCase();
      var phone = String(c.phone || '').toLowerCase();
      var email = String(c.email || '').toLowerCase();
      return name.indexOf(query) !== -1 || phone.indexOf(query) !== -1 || email.indexOf(query) !== -1;
    });
  }

  function buildAvatarMarkup(contact, extraClass) {
    var cls = extraClass || 'contact-avatar';
    if (contact.photo) {
      return '<img class="' + cls + '" src="' + contact.photo + '" alt="' + escapeHtml(contact.name) + ' photo">';
    }
    var initials = escapeHtml(getInitials(contact.name));
    var gradient = getAvatarGradient(contact.name);
    var initialsClass = extraClass === 'side-contact-avatar' ? 'side-contact-initials' : 'contact-avatar-initials';
    return '<div class="' + initialsClass + '" style="background:' + gradient + ';" aria-hidden="true">' + initials + '</div>';
  }

  function buildContactCard(contact) {
    var phoneHref = getTelHref(contact.phone);
    var hasEmail = !!String(contact.email || '').trim();
    var emailHref = 'mailto:' + String(contact.email || '').trim();
    var group = String(contact.group || '').trim();

    var favBadge = contact.isFavorite
      ? '<span class="avatar-badge-fav" title="Favorite"><i class="bi bi-star-fill"></i></span>'
      : '';

    var groupTag = group
      ? '<span class="group-badge ' + getGroupClass(group) + '">' + escapeHtml(group) + '</span>'
      : '';

    var emailDetail = hasEmail
      ? '<div class="contact-detail">' +
          '<span class="contact-detail-icon email"><i class="bi bi-envelope-fill"></i></span>' +
          '<span class="contact-detail-text">' + escapeHtml(contact.email) + '</span>' +
        '</div>'
      : '';

    var mailButton = hasEmail
      ? '<a class="action-btn action-btn-mail" href="' + escapeHtml(emailHref) + '" title="Send email" aria-label="Email ' + escapeHtml(contact.name) + '">' +
          '<i class="bi bi-envelope-fill"></i>' +
        '</a>'
      : '<button type="button" class="action-btn action-btn-mail" data-action="no-email" title="No email address" aria-label="No email address for ' + escapeHtml(contact.name) + '">' +
          '<i class="bi bi-envelope"></i>' +
        '</button>';

    var starClass = contact.isFavorite ? ' is-fav' : '';
    var starIcon = contact.isFavorite ? 'bi-star-fill' : 'bi-star';

    return (
      '<div class="col-12 col-md-6 col-xl-4">' +
        '<article class="card contact-card h-100" data-id="' + escapeHtml(contact.id) + '">' +
          '<div class="card-body p-3 p-xl-4 d-flex flex-column gap-3">' +
            '<div class="d-flex align-items-start gap-3">' +
              '<div class="contact-avatar-wrap">' +
                buildAvatarMarkup(contact, 'contact-avatar') +
                favBadge +
              '</div>' +
              '<div class="flex-grow-1 min-w-0">' +
                '<h3 class="contact-name mb-2" title="' + escapeHtml(contact.name) + '">' + escapeHtml(contact.name) + '</h3>' +
                '<div class="d-flex flex-column gap-2">' +
                  '<div class="contact-detail">' +
                    '<span class="contact-detail-icon phone"><i class="bi bi-telephone-fill"></i></span>' +
                    '<span class="contact-detail-text">' + escapeHtml(contact.phone) + '</span>' +
                  '</div>' +
                  emailDetail +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="d-flex align-items-center gap-2 flex-wrap">' +
              groupTag +
            '</div>' +

            '<div class="contact-card-footer pt-3 mt-auto d-flex align-items-center justify-content-between gap-2">' +
              '<div class="d-flex align-items-center gap-2">' +
                '<a class="action-btn action-btn-call" href="' + escapeHtml(phoneHref) + '" title="Call" aria-label="Call ' + escapeHtml(contact.name) + '">' +
                  '<i class="bi bi-telephone-fill"></i>' +
                '</a>' +
                mailButton +
              '</div>' +
              '<div class="d-flex align-items-center gap-2">' +
                '<button type="button" class="action-btn action-btn-star' + starClass + '" data-action="toggle-favorite" data-id="' + escapeHtml(contact.id) + '" title="' + (contact.isFavorite ? 'Remove from favorites' : 'Add to favorites') + '" aria-label="Toggle favorite for ' + escapeHtml(contact.name) + '" aria-pressed="' + (contact.isFavorite ? 'true' : 'false') + '">' +
                  '<i class="bi ' + starIcon + '"></i>' +
                '</button>' +
                '<button type="button" class="action-btn action-btn-edit" data-action="edit" data-id="' + escapeHtml(contact.id) + '" title="Edit contact" aria-label="Edit ' + escapeHtml(contact.name) + '">' +
                  '<i class="bi bi-pencil-fill"></i>' +
                '</button>' +
                '<button type="button" class="action-btn action-btn-delete" data-action="delete" data-id="' + escapeHtml(contact.id) + '" title="Delete contact" aria-label="Delete ' + escapeHtml(contact.name) + '">' +
                  '<i class="bi bi-trash-fill"></i>' +
                '</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</article>' +
      '</div>'
    );
  }

  function renderContacts() {
    var list = getFilteredContacts();
    var query = searchInputEl.value.trim();

    if (list.length === 0) {
      var emptyText = query
        ? 'No results match "' + escapeHtml(query) + '". Try a different search.'
        : 'Click "Add Contact" to get started';

      contactsListEl.innerHTML =
        '<div class="col-12">' +
          '<div class="empty-state">' +
            '<div class="empty-icon-wrap">' +
              '<i class="bi bi-person-lines-fill"></i>' +
            '</div>' +
            '<h3 class="empty-title">No contacts found</h3>' +
            '<p class="empty-text">' + emptyText + '</p>' +
          '</div>' +
        '</div>';
      return;
    }

    var html = '';
    for (var i = 0; i < list.length; i++) {
      html += buildContactCard(list[i]);
    }
    contactsListEl.innerHTML = html;
  }

  function buildFavoriteItem(contact) {
    var phoneHref = getTelHref(contact.phone);
    var actionTitle = 'Call ' + escapeHtml(contact.name);

    return (
      '<div class="side-contact-item">' +
        buildAvatarMarkup(contact, 'side-contact-avatar') +
        '<div class="flex-grow-1 min-w-0">' +
          '<p class="side-contact-name mb-0" title="' + escapeHtml(contact.name) + '">' + escapeHtml(contact.name) + '</p>' +
          '<p class="side-contact-phone mb-0" title="' + escapeHtml(contact.phone) + '">' + escapeHtml(contact.phone) + '</p>' +
        '</div>' +
        '<a class="side-call-btn" href="' + escapeHtml(phoneHref) + '" title="' + actionTitle + '" aria-label="' + actionTitle + '">' +
          '<i class="bi bi-telephone-fill"></i>' +
        '</a>' +
      '</div>'
    );
  }

  function renderFavorites() {
    var favs = contacts.filter(function (c) { return !!c.isFavorite; });

    if (favs.length === 0) {
      favoritesListEl.innerHTML = '<p class="side-empty mb-0">No favorites yet</p>';
      return;
    }

    var html = '<div class="d-flex flex-column gap-2">';
    for (var i = 0; i < favs.length; i++) {
      html += buildFavoriteItem(favs[i]);
    }
    html += '</div>';
    favoritesListEl.innerHTML = html;
  }

  function renderCounts() {
    contactsCountTextEl.textContent = String(contacts.length);
  }

  function render() {
    renderCounts();
    renderContacts();
    renderFavorites();
  }

  /* modal and form */
  function resetAvatarPreview() {
    currentPhotoData = '';
    avatarPreviewImgEl.src = '';
    avatarPreviewEl.classList.remove('has-photo');
  }

  function setAvatarPreview(dataUrl) {
    currentPhotoData = dataUrl || '';
    if (currentPhotoData) {
      avatarPreviewImgEl.src = currentPhotoData;
      avatarPreviewEl.classList.add('has-photo');
    } else {
      avatarPreviewImgEl.src = '';
      avatarPreviewEl.classList.remove('has-photo');
    }
  }

  function openAddModal() {
    editingId = null;
    contactFormEl.reset();
    contactIdEl.value = '';
    clearErrors();
    resetAvatarPreview();
    contactModalLabelEl.textContent = 'Add New Contact';
    btnSaveContactEl.innerHTML = '<i class="bi bi-check-lg" aria-hidden="true"></i><span>Save Contact</span>';
    contactModal.show();
  }

  function openEditModal(id) {
    var contact = contacts.find(function (c) { return c.id === id; });
    if (!contact) return;

    editingId = id;
    clearErrors();
    contactIdEl.value = contact.id;
    fullNameEl.value = contact.name || '';
    phoneNumberEl.value = contact.phone || '';
    emailAddressEl.value = contact.email || '';
    addressEl.value = contact.address || '';
    groupEl.value = contact.group || '';
    notesEl.value = contact.notes || '';
    isFavoriteEl.checked = !!contact.isFavorite;
    setAvatarPreview(contact.photo || '');

    contactModalLabelEl.textContent = 'Edit Contact';
    btnSaveContactEl.innerHTML = '<i class="bi bi-check-lg" aria-hidden="true"></i><span>Update Contact</span>';
    contactModal.show();
  }

  function closeModal() {
    contactModal.hide();
  }

  function readPhotoFile(file) {
    if (!file) return;

    if (!file.type || file.type.indexOf('image/') !== 0) {
      showError('Invalid file', 'Please select a valid image file.');
      photoInputEl.value = '';
      return;
    }

    if (file.size > MAX_PHOTO_SIZE) {
      showError('Photo too large', 'Please choose an image smaller than 200 KB so it can be saved in your browser.');
      photoInputEl.value = '';
      return;
    }

    var reader = new FileReader();
    reader.onload = function (e) {
      var result = e && e.target ? e.target.result : '';
      setAvatarPreview(String(result || ''));
    };
    reader.onerror = function () {
      showError('Could not read photo', 'Something went wrong while reading the image. Please try another file.');
    };
    reader.readAsDataURL(file);
  }

  function getFormData() {
    return {
      name: fullNameEl.value.trim(),
      phone: phoneNumberEl.value.trim(),
      email: emailAddressEl.value.trim(),
      address: addressEl.value.trim(),
      group: groupEl.value,
      notes: notesEl.value.trim(),
      isFavorite: !!isFavoriteEl.checked,
      photo: currentPhotoData || ''
    };
  }

  function upsertContact() {
    if (!validateForm()) {
      var firstInvalid = contactFormEl.querySelector('.form-control-custom.has-error');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    var data = getFormData();

    if (editingId) {
      var index = contacts.findIndex(function (c) { return c.id === editingId; });
      if (index === -1) {
        showError('Contact not found', 'This contact could not be found. It may have been removed.');
        return;
      }

      contacts[index] = {
        id: editingId,
        name: data.name,
        phone: data.phone,
        email: data.email,
        address: data.address,
        group: data.group,
        notes: data.notes,
        isFavorite: data.isFavorite,
        photo: data.photo,
        createdAt: contacts[index].createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      saveContacts();
      render();
      closeModal();
      showToast('success', 'Contact updated');
      return;
    }

    var newContact = {
      id: generateId(),
      name: data.name,
      phone: data.phone,
      email: data.email,
      address: data.address,
      group: data.group,
      notes: data.notes,
      isFavorite: data.isFavorite,
      photo: data.photo,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    contacts.unshift(newContact);
    saveContacts();
    render();
    closeModal();
    showToast('success', 'Contact added');
  }

  /* actions */
  function deleteContact(id) {
    var contact = contacts.find(function (c) { return c.id === id; });
    if (!contact) return;

    Swal.fire({
      title: 'Delete Contact?',
      html: 'Are you sure you want to delete <strong>' + escapeHtml(contact.name) + '</strong>? This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Yes, delete it',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      focusCancel: true
    }).then(function (result) {
      if (!result.isConfirmed) return;

      var idx = contacts.findIndex(function (c) { return c.id === id; });
      if (idx === -1) return;

      contacts.splice(idx, 1);
      saveContacts();
      render();
      showToast('success', 'Contact deleted');
    });
  }

  function toggleFavorite(id) {
    var contact = contacts.find(function (c) { return c.id === id; });
    if (!contact) return;

    contact.isFavorite = !contact.isFavorite;
    contact.updatedAt = new Date().toISOString();
    saveContacts();
    render();
  }

  function handleNoEmail() {
    Swal.fire({
      icon: 'info',
      title: 'No email address',
      text: 'This contact does not have an email address.',
      confirmButtonColor: '#7c3aed'
    });
  }

  /* event wiring */
  function handleContactsListClick(event) {
    var btn = event.target.closest('[data-action]');
    if (!btn) return;

    var action = btn.getAttribute('data-action');
    var id = btn.getAttribute('data-id');

    if (action === 'edit') {
      if (id) openEditModal(id);
      return;
    }

    if (action === 'delete') {
      if (id) deleteContact(id);
      return;
    }

    if (action === 'toggle-favorite') {
      if (id) toggleFavorite(id);
      return;
    }

    if (action === 'no-email') {
      handleNoEmail();
    }
  }

  function attachEvents() {
    btnOpenAddEl.addEventListener('click', openAddModal);

    contactFormEl.addEventListener('submit', function (e) {
      e.preventDefault();
      upsertContact();
    });

    btnChangePhotoEl.addEventListener('click', function () {
      photoInputEl.click();
    });

    photoInputEl.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      readPhotoFile(file);
      photoInputEl.value = '';
    });

    contactsListEl.addEventListener('click', handleContactsListClick);

    searchInputEl.addEventListener('input', function () {
      renderContacts();
    });

    attachFieldListeners();

    contactModalEl.addEventListener('hidden.bs.modal', function () {
      editingId = null;
      contactFormEl.reset();
      clearErrors();
      resetAvatarPreview();
    });
  }

  /* init */
  function init() {
    contacts = loadContacts();
    attachEvents();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
