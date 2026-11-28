/* English and Tamil words. Each row is [English, Tamil]. */
(function () {
  var W = {
    tagline: ["Live Shift Planner", "நேரடி ஷிப்ட் திட்டமிடல்"],
    theme: ["Light / Dark", "வெளிச்சம் / இருள்"], username: ["Username", "பயனர் பெயர்"], password: ["Password", "கடவுச்சொல்"],
    password_again: ["Password again", "கடவுச்சொல் மீண்டும்"], login: ["Log in", "உள்நுழை"], logout: ["Log out", "வெளியேறு"],
    login_error: ["Wrong username or password.", "பயனர் பெயர் அல்லது கடவுச்சொல் தவறு."],
    new_here: ["New here? Create an account", "புதியவரா? கணக்கு உருவாக்குங்கள்"], have_account: ["Already have an account? Log in", "கணக்கு உள்ளதா? உள்நுழையுங்கள்"],
    create_account: ["Create account", "கணக்கு உருவாக்கு"], want_role: ["I want to be", "என் பொறுப்பு"], role_note: ["Organizer and Zone Lead need admin approval.", "ஒருங்கிணைப்பாளர், பகுதித் தலைவர் பொறுப்புகளுக்கு நிர்வாகி ஒப்புதல் தேவை."],
    role_volunteer: ["Volunteer", "தன்னார்வலர்"], role_organizer: ["Organizer", "ஒருங்கிணைப்பாளர்"], role_zone_lead: ["Zone Lead", "பகுதித் தலைவர்"], role_admin: ["Administrator", "நிர்வாகி"],
    checkin: ["Attendance check-in", "வருகைப் பதிவு"], confirm_present: ["Confirm present", "வந்ததை உறுதி செய்"], checked_in: ["Checked in successfully", "வருகை பதிவானது"], back: ["Back to dashboard", "முகப்புக்குத் திரும்பு"],
    no_permission: ["You do not have permission for this page.", "இந்தப் பக்கத்தைப் பார்க்க உங்களுக்கு அனுமதி இல்லை."], page_missing: ["This page was not found.", "பக்கம் கிடைக்கவில்லை."], no_certificate: ["Finish one shift to get your certificate.", "சான்றிதழ் பெற ஒரு ஷிப்டையாவது முடிக்கவும்."],
    offline: ["No connection. The information may be old.", "இணைப்பு இல்லை. தகவல் பழையதாக இருக்கலாம்."], online: ["Connected again", "மீண்டும் இணைந்தது"], last_updated: ["Last updated", "கடைசியாகப் புதுப்பித்தது"], alerts: ["Alerts", "அறிவிப்புகள்"],
    tab_home: ["Home", "முகப்பு"], tab_charts: ["Charts", "வரைபடங்கள்"], tab_calendar: ["Calendar", "நாள்காட்டி"], tab_awards: ["My awards", "என் விருதுகள்"], tab_manage: ["Manage", "நிர்வகி"], tab_users: ["Users", "பயனர்கள்"], tab_audit: ["History", "மாற்ற வரலாறு"],
    search: ["Search event, shift or zone", "நிகழ்வு, ஷிப்ட், பகுதி தேடு"], all_zones: ["All zones", "எல்லாப் பகுதிகளும்"], upcoming: ["Upcoming", "வரவிருப்பவை"], past: ["Finished", "முடிந்தவை"], all: ["All", "அனைத்தும்"], only_open: ["Only with free places", "காலி இடம் உள்ளவை மட்டும்"],
    col_shifts: ["Events & Shifts", "நிகழ்வுகள் & ஷிப்டுகள்"], col_seats: ["Live Places", "நேரடி காலி இடங்கள்"], col_mine: ["My Activity", "என் செயல்பாடு"], tap_card: ["Tap a card to turn it over", "விவரம் பார்க்க அட்டையைத் தொடுங்கள்"], empty: ["Nothing to show yet.", "இன்னும் எதுவும் இல்லை."],
    free_places: ["free places", "காலி இடங்கள்"], total_places: ["Total places", "மொத்த இடங்கள்"], filled: ["Filled", "நிரம்பியவை"], free: ["Free", "காலி"], waiting: ["Waiting", "காத்திருப்போர்"], zone: ["Zone", "பகுதி"], event: ["Event", "நிகழ்வு"],
    needs_ok: ["Needs approval", "ஒப்புதல் தேவை"], join: ["Join this shift", "இந்த ஷிப்டில் சேர்"], join_wait: ["Join waiting list", "காத்திருப்புப் பட்டியலில் சேர்"], leave: ["Leave this shift", "ஷிப்டிலிருந்து விலகு"], show_qr: ["My QR code", "என் QR குறியீடு"], flip_back: ["Turn back", "திருப்பு"],
    qr_help: ["Show this to your Zone Lead. They scan it or type the code.", "இதைப் பகுதித் தலைவரிடம் காட்டுங்கள். அவர் ஸ்கேன் செய்யலாம் அல்லது குறியீட்டை தட்டச்சு செய்யலாம்."], type_code: ["Type the volunteer's check-in code", "தன்னார்வலரின் வருகைக் குறியீட்டை உள்ளிடுக"],
    st_pending: ["Waiting for approval", "ஒப்புதலுக்காகக் காத்திருக்கிறது"], st_approved: ["Confirmed", "உறுதியானது"], st_waitlisted: ["On waiting list", "காத்திருப்புப் பட்டியலில்"], st_withdrawn: ["You left", "விலகினீர்கள்"], st_rejected: ["Not accepted", "ஏற்கப்படவில்லை"], st_draft: ["Draft", "வரைவு"], st_published: ["Published", "வெளியிடப்பட்டது"], st_cancelled: ["Cancelled", "ரத்து செய்யப்பட்டது"],
    yes: ["Yes, confirm", "ஆம், உறுதி செய்"], no: ["No, go back", "வேண்டாம்"], sure: ["Please confirm", "உறுதிப்படுத்துங்கள்"], done: ["Done", "முடிந்தது"], retry: ["Try again", "மீண்டும் முயற்சி"],
    my_schedule: ["My shifts", "என் ஷிப்டுகள்"], reminder: ["Starts within 24 hours", "24 மணி நேரத்தில் தொடங்கும்"], announcements: ["Messages from organizers", "ஒருங்கிணைப்பாளர் செய்திகள்"], recent_alerts: ["Recent alerts", "சமீபத்திய அறிவிப்புகள்"], mark_read: ["Mark all as read", "அனைத்தையும் படித்ததாகக் குறி"],
    t_volunteers: ["Volunteers", "தன்னார்வலர்கள்"], t_available: ["Open shifts", "நடப்பு ஷிப்டுகள்"], t_completed: ["Finished shifts", "முடிந்த ஷிப்டுகள்"], t_attendance: ["Attendance", "வருகை சதவீதம்"], t_hours: ["My hours", "என் சேவை நேரம்"],
    d_volunteers: ["People registered as volunteers.", "தன்னார்வலராகப் பதிவு செய்தவர்கள்."], d_available: ["Published shifts that have not ended.", "வெளியிடப்பட்டு இன்னும் முடியாத ஷிப்டுகள்."], d_completed: ["Published shifts that are over.", "முடிந்துவிட்ட ஷிப்டுகள்."], d_attendance: ["Out of marked records, how many were present. Volunteers see only their own.", "பதிவானவற்றில் எத்தனை பேர் வந்தார்கள். தன்னார்வலருக்குத் தன் பதிவு மட்டும்."], d_hours: ["Hours from shifts where you were marked present.", "நீங்கள் வந்ததாகப் பதிவான ஷிப்டுகளின் மணி நேரம்."],
    ch_seats: ["Filled and free places", "நிரம்பிய / காலி இடங்கள்"], ch_zones: ["Volunteers in each zone", "பகுதி வாரியாகத் தன்னார்வலர்கள்"], ch_daily: ["Daily signups (14 days)", "தினசரி பதிவுகள் (14 நாள்)"], ch_attend: ["Present and absent", "வந்தவர்கள் / வராதவர்கள்"], ch_timeline: ["My shift timeline", "என் ஷிப்ட் காலவரிசை"],
    present: ["Present", "வந்தார்"], absent: ["Absent", "வரவில்லை"], signups: ["Signups", "பதிவுகள்"], clash: ["Time clash with another shift", "இதே நேரத்தில் வேறு ஷிப்ட் உள்ளது"],
    badges: ["My badges", "என் பேட்ஜ்கள்"], b_first_step: ["First Step", "முதல் அடி"], b_regular: ["Regular Helper", "தொடர் உதவியாளர்"], b_ten_hours: ["10 Hour Star", "10 மணி நேர நட்சத்திரம்"], b_champion: ["Champion", "சாம்பியன்"], shifts: ["shifts", "ஷிப்டுகள்"], hours: ["hours", "மணி நேரம்"], locked: ["Not yet earned", "இன்னும் பெறவில்லை"], earned: ["Earned", "பெற்றது"],
    leaderboard: ["Top volunteers", "சிறந்த தன்னார்வலர்கள்"], certificate: ["Download certificate (PDF)", "சான்றிதழ் பதிவிறக்கு (PDF)"], my_history: ["My finished shifts", "நான் முடித்த ஷிப்டுகள்"],
    new_event: ["New event", "புதிய நிகழ்வு"], new_shift: ["New shift", "புதிய ஷிப்ட்"], edit: ["Edit", "திருத்து"], publish: ["Publish", "வெளியிடு"], cancel_shift: ["Cancel shift", "ஷிப்டை ரத்து செய்"], send_message: ["Send message to all", "அனைவருக்கும் செய்தி அனுப்பு"], message: ["Message", "செய்தி"], name: ["Name", "பெயர்"], title: ["Shift name", "ஷிப்ட் பெயர்"], start: ["Start", "தொடக்கம்"], end: ["End", "முடிவு"], save: ["Save", "சேமி"], send: ["Send", "அனுப்பு"],
    approve: ["Approve", "ஏற்றுக்கொள்"], reject: ["Reject", "நிராகரி"], role: ["Role", "பொறுப்பு"], asked: ["Asked for", "கேட்டது"],
    moved_warning: ["These volunteers will move to the waiting list. Their records are kept:", "இவர்கள் காத்திருப்புப் பட்டியலுக்கு மாற்றப்படுவார்கள். பதிவுகள் அழியாது:"],
    a_time: ["Time", "நேரம்"], a_who: ["Who", "யார்"], a_action: ["Action", "செயல்"], a_target: ["Record", "பதிவு"], a_change: ["Old → New", "பழையது → புதியது"], a_result: ["Result", "முடிவு"],
    n_signup_approved: ["Your place is confirmed", "உங்கள் இடம் உறுதியானது"], n_signup_pending: ["Request sent. Waiting for approval", "கோரிக்கை அனுப்பப்பட்டது"], n_signup_waitlisted: ["You are on the waiting list", "காத்திருப்புப் பட்டியலில் சேர்ந்தீர்கள்"], n_approved: ["Your request was approved", "கோரிக்கை ஏற்கப்பட்டது"], n_rejected: ["Your request was not accepted", "கோரிக்கை ஏற்கப்படவில்லை"], n_withdrawn: ["You left a shift", "ஷிப்டிலிருந்து விலகினீர்கள்"], n_promoted: ["A place opened. You moved up from the waiting list", "இடம் காலியானது. காத்திருப்பிலிருந்து சேர்க்கப்பட்டீர்கள்"], n_schedule_changed: ["Shift schedule changed", "ஷிப்ட் அட்டவணை மாறியது"], n_cancelled: ["Shift cancelled", "ஷிப்ட் ரத்து"], n_moved_clash: ["Moved to waiting list: time clash", "நேர மோதலால் காத்திருப்புக்கு மாற்றம்"], n_moved_capacity: ["Moved to waiting list: fewer places", "இடங்கள் குறைந்ததால் காத்திருப்புக்கு மாற்றம்"], n_announcement: ["Message", "செய்தி"], n_checked_in: ["Attendance recorded: present", "வருகை பதிவானது"], n_marked_absent: ["Marked absent", "வரவில்லை எனப் பதிவு"], n_role_changed: ["Your role changed", "உங்கள் பொறுப்பு மாறியது"],
    err_forbidden: ["You are not allowed to do this.", "இதைச் செய்ய உங்களுக்கு அனுமதி இல்லை."], err_duplicate: ["You have already joined this shift.", "ஏற்கனவே சேர்ந்துள்ளீர்கள்."], err_overlap: ["You have another shift at the same time.", "இதே நேரத்தில் வேறு ஷிப்ட் உள்ளது."], err_not_open: ["This shift is not open.", "இந்த ஷிப்ட் திறந்திருக்கவில்லை."], err_shift_over: ["This shift is already over.", "ஷிப்ட் முடிந்துவிட்டது."], err_was_rejected: ["Your earlier request was not accepted.", "முந்தைய கோரிக்கை ஏற்கப்படவில்லை."], err_not_signed_up: ["You are not in this shift.", "நீங்கள் இந்த ஷிப்டில் இல்லை."], err_already_started: ["The shift has already started.", "ஷிப்ட் தொடங்கிவிட்டது."], err_not_pending: ["This request was already handled.", "இந்தக் கோரிக்கை ஏற்கனவே முடிவானது."], err_invalid: ["Please check the details you entered.", "உள்ளிட்ட விவரங்களைச் சரிபார்க்கவும்."], err_bad_time: ["End time must be after start time.", "முடிவு நேரம் தொடக்கத்துக்குப் பின் இருக்க வேண்டும்."], err_stale: ["Someone else changed this shift. Close and open it again.", "வேறொருவர் இதை மாற்றியுள்ளார். மூடி மீண்டும் திறக்கவும்."], err_cancelled: ["This shift is cancelled.", "ஷிப்ட் ரத்து செய்யப்பட்டது."], err_bad_transition: ["This change is not possible.", "இந்த மாற்றம் சாத்தியமில்லை."], err_not_approved: ["Only confirmed volunteers can be marked.", "உறுதியானவர்களுக்கு மட்டுமே வருகை பதியலாம்."], err_checkin_closed: ["Check-in is not open at this time.", "இந்த நேரத்தில் வருகைப் பதிவு இல்லை."], err_already_marked: ["Attendance is already recorded.", "வருகை ஏற்கனவே பதிவானது."], err_zone_needed: ["Choose a zone for the Zone Lead.", "பகுதித் தலைவருக்குப் பகுதியைத் தேர்வு செய்க."], err_not_found: ["Record not found.", "பதிவு கிடைக்கவில்லை."], err_busy: ["Server is busy. Try again.", "சர்வர் பிஸி. மீண்டும் முயலவும்."], err_network: ["Could not reach the server.", "சர்வரைத் தொடர்பு கொள்ள முடியவில்லை."]
  };
  function load(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
  var lang = "en";
  window.t = function (key) { return W[key] ? W[key][lang === "ta" ? 1 : 0] : key; };
  window.getLang = function () { return lang; };
  window.applyWords = function () {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-t]").forEach(function (el) { if (W[el.getAttribute("data-t")]) el.textContent = t(el.getAttribute("data-t")); });
    document.querySelectorAll("[data-tp]").forEach(function (el) { el.placeholder = t(el.getAttribute("data-tp")); });
    document.querySelectorAll("[data-lang-toggle]").forEach(function (el) { el.textContent = lang === "ta" ? "English" : "தமிழ்"; });
  };
  if (load("vc_theme", "dark") === "light") document.documentElement.classList.add("light");
  document.addEventListener("DOMContentLoaded", function () {
    applyWords();
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-lang-toggle]")) {
        lang = lang === "ta" ? "en" : "ta"; save("vc_lang", lang); applyWords();
        document.dispatchEvent(new Event("langchange"));
      }
      if (e.target.closest("[data-theme-toggle]")) {
        save("vc_theme", document.documentElement.classList.toggle("light") ? "light" : "dark");
      }
    });
  });
})();
