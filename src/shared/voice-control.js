(function () {
  "use strict";

  if (window.MindMirrorVoice) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const homeLink = document.querySelector(".app-brand[href], .brand[href]");
  const homeUrl = homeLink ? new URL(homeLink.getAttribute("href"), document.baseURI) : new URL("index.html", document.baseURI);
  const voiceRoot = document.createElement("aside");
  const state = {
    open: false,
    listening: false,
    recognition: null,
    lastCommand: ""
  };

  const numberWords = {
    a: 1,
    an: 1,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
    hundred: 100
  };

  const pageAliases = [
    { key: "home", terms: ["home", "dashboard", "start"] },
    { key: "routine", terms: ["routine", "daily routine", "tasks", "habits"] },
    { key: "workout", terms: ["workout", "workouts", "training", "exercise"] },
    { key: "water", terms: ["water", "hydration", "hydration tracker"] },
    { key: "learning", terms: ["learning", "learn", "practice", "learning space"] },
    { key: "account", terms: ["account", "profile", "settings"] },
    { key: "feedback", terms: ["feedback", "send feedback"] },
    { key: "workout-generator", terms: ["workout generator", "generate workout"] },
    { key: "capacity", terms: ["capacity", "capacity maintenance", "maintain capacity"] },
    { key: "pushup-challenge", terms: ["push up challenge", "pushup challenge", "100 day challenge", "push ups challenge"] },
    { key: "dictation", terms: ["english dictation", "dictation", "english practice"] },
    { key: "skills", terms: ["skills", "skills list"] }
  ];

  function normalize(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[’']/g, "")
      .replace(/[^a-z0-9\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function cleanCommand(value) {
    return normalize(value)
      .replace(/^(?:hey\s+)?(?:mind\s+mirror|mindmirror|mirror)\s+/, "")
      .replace(/^please\s+/, "")
      .trim();
  }

  function isVisible(element) {
    if (!element || element.hidden || element.disabled) return false;
    const style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function setStatus(message, kind) {
    const status = voiceRoot.querySelector("[data-voice-status]");
    if (!status) return;
    status.textContent = message;
    status.className = `voice-control__status${kind ? ` is-${kind}` : ""}`;
  }

  function setTranscript(text) {
    const transcript = voiceRoot.querySelector("[data-voice-transcript]");
    if (transcript) transcript.textContent = text || "Your words will appear here";
  }

  function setOpen(open) {
    state.open = open;
    const panel = voiceRoot.querySelector("[data-voice-panel]");
    const trigger = voiceRoot.querySelector("[data-voice-trigger]");
    if (panel) panel.hidden = !open;
    if (trigger) {
      trigger.setAttribute("aria-expanded", String(open));
      trigger.classList.toggle("is-open", open);
    }
  }

  function setListening(listening) {
    state.listening = listening;
    const trigger = voiceRoot.querySelector("[data-voice-trigger]");
    const label = voiceRoot.querySelector("[data-voice-trigger-label]");
    if (trigger) {
      trigger.classList.toggle("is-listening", listening);
      trigger.setAttribute("aria-label", listening ? "Stop voice control" : "Start voice control");
    }
    if (label) label.textContent = listening ? "Listening" : "Voice control";
    const listenButton = voiceRoot.querySelector("[data-voice-listen]");
    if (listenButton) listenButton.textContent = listening ? "Stop listening" : "Start listening";
    if (listening) setStatus("Listening… say a command", "listening");
  }

  function announce(message, kind) {
    setStatus(message, kind);
    const live = voiceRoot.querySelector("[data-voice-live]");
    if (live) live.textContent = message;
  }

  function speak(message) {
    if (typeof window.speechSynthesis !== "object" || typeof window.SpeechSynthesisUtterance !== "function") return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new window.SpeechSynthesisUtterance(message));
  }

  function clickElement(element) {
    if (!element || !isVisible(element)) return false;
    element.focus({ preventScroll: true });
    element.click();
    return true;
  }

  function fillElement(element, value) {
    if (!element || !isVisible(element)) return false;
    element.focus();
    element.value = value;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function firstExisting(selectors) {
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (isVisible(element)) return element;
    }
    return null;
  }

  function pageUrl(key) {
    const relativePaths = {
      home: "index.html",
      routine: "src/features/routine/routine.html",
      workout: "src/features/workout/workout.html",
      water: "src/features/water/water.html",
      learning: "src/features/learning/learning.html",
      account: "src/features/account/account.html",
      feedback: "src/features/account/feedback.html",
      "workout-generator": "src/features/workout/workout-generator.html",
      capacity: "src/features/workout/capacity-maintenance.html",
      "pushup-challenge": "src/features/workout/pushup-challenge.html",
      dictation: "src/features/learning/english-dictation/english-dictation.html",
      skills: "src/features/learning/skills-list/skills-list.html"
    };
    return new URL(relativePaths[key], homeUrl);
  }

  function currentUrlMatches(url) {
    return window.location.pathname === url.pathname && window.location.search === url.search;
  }

  function navigateTo(key) {
    const url = pageUrl(key);
    if (currentUrlMatches(url)) {
      announce("You are already here.");
      return true;
    }
    announce(`Opening ${key.replace(/-/g, " ")}…`, "success");
    window.setTimeout(() => {
      window.location.href = url.href;
    }, 120);
    return true;
  }

  function findPageTarget(target) {
    const value = normalize(target);
    const exact = pageAliases.find(page => page.terms.some(term => value === term));
    if (exact) return exact.key;
    return pageAliases
      .map(page => ({ page, matchLength: Math.max(...page.terms.filter(term => value.includes(term)).map(term => term.length), 0) }))
      .filter(item => item.matchLength > 0)
      .sort((first, second) => second.matchLength - first.matchLength)[0]?.page.key || null;
  }

  function extractQuantity(text, fallback = 1) {
    const source = normalize(text);
    const numeric = source.match(/\b\d+\b/);
    if (numeric) return Number(numeric[0]);
    const values = source.split(" ").map(token => numberWords[token]).filter(value => value !== undefined);
    if (!values.length) return fallback;
    let total = 0;
    let current = 0;
    values.forEach(value => {
      if (value === 100) {
        current = (current || 1) * 100;
        total += current;
        current = 0;
      } else {
        current += value;
      }
    });
    return total + current;
  }

  function clickSelector(selectors, successMessage) {
    const element = firstExisting(selectors);
    if (!element) return false;
    clickElement(element);
    if (successMessage) announce(successMessage, "success");
    return true;
  }

  function findButton(target) {
    const value = normalize(target);
    const candidates = [...document.querySelectorAll("button, [role=button], a, label")]
      .filter(element => !voiceRoot.contains(element) && isVisible(element));
    const labels = element => [
      element.getAttribute("aria-label"),
      element.getAttribute("title"),
      element.dataset.voiceLabel,
      element.textContent,
      element.id.replace(/([a-z])([A-Z])/g, "$1 $2")
    ].filter(Boolean).map(normalize);

    return candidates.find(element => labels(element).some(label => label === value))
      || candidates.find(element => labels(element).some(label => label.includes(value) || value.includes(label)));
  }

  function findInput(target) {
    const value = normalize(target);
    const candidates = [...document.querySelectorAll("input, textarea, select")]
      .filter(element => !voiceRoot.contains(element) && isVisible(element));
    return candidates.find(element => {
      const label = document.querySelector(`label[for="${CSS.escape(element.id)}"]`);
      const labels = [element.id, element.name, element.placeholder, element.getAttribute("aria-label"), label?.textContent]
        .filter(Boolean).map(normalize);
      return labels.some(labelText => labelText === value || labelText.includes(value) || value.includes(labelText));
    });
  }

  function setSelectValue(select, requested) {
    if (!select) return false;
    const value = normalize(requested);
    const option = [...select.options].find(item => normalize(item.textContent) === value || normalize(item.value) === value);
    if (!option) return false;
    select.value = option.value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    select.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }

  function checkTask(target) {
    const query = normalize(target).replace(/^(?:the\s+)?task\s+/, "");
    return setTaskState(query, true);
  }

  function taskRows() {
    return [...document.querySelectorAll(".task-item")].filter(isVisible);
  }

  function findTaskRow(target, preferredType) {
    const query = normalize(target).replace(/^(?:the\s+)?(?:daily\s+|holiday\s+)?task\s+/, "");
    const rows = taskRows();
    const matches = rows.filter(row => normalize(row.textContent).includes(query));
    if (!matches.length) return null;
    if (preferredType === "holiday") {
      return matches.find(row => row.closest("#HtaskContainer")) || null;
    }
    if (preferredType === "daily") {
      return matches.find(row => !row.closest("#HtaskContainer")) || null;
    }
    return matches[0];
  }

  function setTaskState(target, checked, preferredType) {
    const row = findTaskRow(target, preferredType);
    const checkbox = row?.querySelector("input[type=checkbox]");
    if (!checkbox) return false;
    if (checkbox.checked !== checked) {
      checkbox.checked = checked;
      checkbox.dispatchEvent(new Event("change", { bubbles: true }));
    }
    announce(`${checked ? "Marked" : "Unmarked"} ${normalize(target)} ${checked ? "complete" : "as incomplete"}.`, "success");
    return true;
  }

  function clickTaskAction(target, action) {
    const preferredType = /holiday/.test(action) ? "holiday" : /daily|custom/.test(action) ? "daily" : undefined;
    const row = findTaskRow(target, preferredType);
    if (!row) return false;
    const buttons = [...row.querySelectorAll("button")].filter(isVisible);
    if (!buttons.length) return false;
    let button;
    if (action === "delete") button = buttons.find(item => /delete|x|❌/i.test(item.textContent)) || buttons[0];
    if (action === "up") button = buttons.find(item => /up|🔼/i.test(item.textContent)) || buttons[1];
    if (action === "down") button = buttons.find(item => /down|🔽/i.test(item.textContent)) || buttons[2];
    if (!button) return false;
    clickElement(button);
    announce(`${action === "delete" ? "Deleted" : `Moved ${action}`} ${normalize(target)}.`, "success");
    return true;
  }

  function clickListItemAction(containerSelector, target, action) {
    const query = normalize(target);
    const rows = [...document.querySelectorAll(`${containerSelector} li, ${containerSelector} tr, ${containerSelector} .skill-card`)]
      .filter(isVisible);
    const row = rows.find(item => normalize(item.textContent).includes(query));
    if (!row) return false;
    const buttons = [...row.querySelectorAll("button")].filter(isVisible);
    const button = buttons.find(item => normalize(item.textContent).includes(normalize(action))) || buttons[0];
    if (!button) return false;
    clickElement(button);
    announce(`${action === "delete" ? "Deleted" : "Opened"} ${query}.`, "success");
    return true;
  }

  function findControlByAliases(aliases) {
    for (const alias of aliases) {
      const input = findInput(alias);
      if (input) return input;
      const button = findButton(alias);
      if (button) return button;
    }
    return null;
  }

  function setRating(value) {
    const rating = Math.max(1, Math.min(5, extractQuantity(value, 0)));
    const radio = document.getElementById(`rating${rating}`);
    if (!radio || !isVisible(radio)) return false;
    radio.checked = true;
    radio.dispatchEvent(new Event("change", { bubbles: true }));
    announce(`Feedback rating set to ${rating} out of 5.`, "success");
    return true;
  }

  function readStatus() {
    const candidates = [
      ["water", "#intakeText"],
      ["hydration", "#intakeText"],
      ["routine", "#progress"],
      ["skill", "#averageSkill"],
      ["skills", "#averageSkill"],
      ["challenge", "#summary"],
      ["workout", "#result"]
    ];
    const requested = candidates.find(([term]) => state.lastCommand.includes(term));
    const match = requested || candidates.find(([, selector]) => document.querySelector(selector));
    if (!match) {
      const heading = document.querySelector("h1");
      if (heading) {
        const message = `${heading.textContent.trim()} is open.`;
        announce(message, "success");
        speak(message);
        return true;
      }
      return false;
    }
    const value = document.querySelector(match[1])?.textContent.trim();
    if (!value) return false;
    const message = `${match[0]} status: ${value}`;
    announce(message, "success");
    speak(message);
    return true;
  }

  function addWater(quantity) {
    const button = document.getElementById("addWaterBtn");
    if (!button || !isVisible(button)) return false;
    const amount = Math.max(1, Math.min(20, quantity));
    for (let index = 0; index < amount; index += 1) button.click();
    announce(`Added ${amount} glass${amount === 1 ? "" : "es"}.`, "success");
    return true;
  }

  function addText(selector, value, buttonSelector, noun) {
    const input = document.querySelector(selector);
    if (!input || !isVisible(input) || !value) return false;
    fillElement(input, value.trim());
    const button = buttonSelector ? document.querySelector(buttonSelector) : null;
    if (button) button.click();
    announce(`Added ${noun}.`, "success");
    return true;
  }

  function addSkillByVoice(command) {
    const detailed = command.match(/^(?:add|create)\s+(?:a\s+)?skill(?:\s+(?:called|named))?\s+(.+?)\s+(?:at|with)\s+(\d+|[a-z]+)\s*(?:percent|%)?(?:\s+(?:and\s+)?(?:work|works|practice)(?:\s+list)?\s+(.+))?$/);
    const bareDetailed = command.match(/^(?:add|create)\s+(?:a\s+)?skill(?:\s+(?:called|named))?\s+(.+?)\s+(\d+|[a-z]+)\s*(?:percent|%)$/);
    const basic = command.match(/^(?:add|create)\s+(?:a\s+)?skill(?:\s+(?:called|named))?\s+(.+)$/);
    const match = detailed || bareDetailed || basic;
    if (!match || !document.getElementById("skillName")) return false;

    fillElement(document.getElementById("skillName"), match[1].trim());
    if (detailed || bareDetailed) {
      fillElement(document.getElementById("skillPercent"), String(extractQuantity(match[2], 0)));
      if (detailed && match[3] && document.getElementById("skillWorks")) fillElement(document.getElementById("skillWorks"), match[3]);
      const addButton = findButton("add skill");
      if (addButton) clickElement(addButton);
      announce(`Added skill ${match[1].trim()}.`, "success");
    } else {
      announce(`Skill name filled. Say “add skill ${match[1].trim()} at 50 percent” to save it.`, "success");
    }
    return true;
  }

  function editSkillByVoice(command) {
    const match = command.match(/^(?:edit|update)\s+skill\s+(.+?)\s+(?:to|at)\s+(\d+|[a-z]+)\s*(?:percent|%)?$/);
    if (!match || !document.getElementById("skillsContainer")) return false;
    const card = [...document.querySelectorAll(".skill-card")]
      .find(item => normalize(item.textContent).includes(normalize(match[1])));
    const editButton = card && [...card.querySelectorAll("button")].find(button => normalize(button.textContent) === "edit");
    if (!editButton) return false;
    clickElement(editButton);
    const percent = extractQuantity(match[2], 0);
    const percentInput = document.getElementById("editSkillPercent");
    if (percentInput) fillElement(percentInput, String(percent));
    const saveButton = findButton("save");
    if (saveButton) clickElement(saveButton);
    announce(`Updated ${match[1]} to ${percent} percent.`, "success");
    return true;
  }

  function handleDirectAction(command) {
    const actions = [
      [/^(?:log in|login|sign in)$/, ["#loginTab", "#loginButton"], "Login form ready."],
      [/^(?:register|sign up|create account)$/, ["#registerTab", "#registerButton"], "Registration form ready."],
      [/^(?:save|update) profile$/, ["#profileSaveButton"], "Profile saved."],
      [/^(?:save|submit) feedback$/, ["#submitFeedback"], "Feedback submitted."],
      [/^(?:migrate|move) guest data$/, ["#migrateButton"], "Guest data migration started."],
      [/^(?:keep|retain) local (?:copy|data)$/, ["#keepGuestButton"], "Local guest copy kept."],
      [/^(?:delete|remove) (?:the )?local guest (?:copy|data)$/, ["#deleteGuestButton"], "Local guest copy deletion requested."],
      [/^(?:retry|try again)$/, ["#retryAccountButton"], "Retrying the account connection."],
      [/^(?:continue|use) (?:as )?guest$/, ["#continueGuestButton"], "Continuing as guest."],
      [/^(?:log out|logout|sign out)$/, ["#logoutButton"], "Logging out."],
      [/^(?:open|show|view) (?:my )?history$/, ["#viewWaterHistoryBtn", "#viewHistoryBtn"], "Showing history."],
      [/^(?:close|hide) history$/, ["#closePrevious", "#viewWaterHistoryBtn"], "History closed."],
      [/^(?:download|export) (?:routine )?progress$/, ["#exportProgressBtn"], "Exporting progress."],
      [/^(?:delete|clear) (?:routine )?progress$/, ["#deleteProgressBtn"], "Progress deletion requested."],
      [/^(?:clear|delete) workout history$/, ["#clearHistoryBtn"], "Workout history deletion requested."],
      [/^(?:reset|delete) (?:all )?(?:push ?up )?challenge data$/, ["#resetTrackerBtn"], "Challenge reset requested."],
      [/^(?:delete|clear) (?:all )?capacity data$/, ['[data-action="delete-data"]'], "Capacity data deletion requested."],
      [/^(?:delete|clear) (?:all )?water data$/, ["#deleteWaterDataBtn"], "Water data deletion requested."],
      [/^(?:clear|delete) (?:all )?affirmations$/, ["#clearAllBtn"], "Affirmations deletion requested."],
      [/^(?:open|launch) chatgpt$/, ["#openChatGPTButton"], "Opening ChatGPT."],
      [/^(?:copy|copy the) prompt$/, ["#copyPromptButton"], "Prompt copied."],
      [/^(?:generate|create) (?:a )?workout$/, ["#generateWorkoutBtn"], "Workout generated."],
      [/^(?:save|store) (?:this )?workout$/, ["#saveBtn"], "Workout saved."],
      [/^(?:mark|complete|finish) (?:the )?(?:whole )?day$/, ["#completeDayBtn", '[data-action="complete-day"]'], "Day completed."],
      [/^(?:add|drink|have) water$/, ["#addWaterBtn"], "Added one glass."],
      [/^(?:remove|subtract) water$/, ["#removeWaterBtn"], "Removed one glass."]
    ];
    const match = actions.find(([pattern]) => pattern.test(command));
    if (!match) return false;
    const [, selectors, message] = match;
    return clickSelector(selectors, message);
  }

  function fillByVoice(command) {
    const explicit = command.match(/^(?:fill|set|type|enter|write)\s+(?:the\s+)?(.+?)\s+(?:with|to)\s+(.+)$/);
    if (explicit) {
      const field = findInput(explicit[1]);
      if (field) {
        if (field.tagName === "SELECT") {
          if (setSelectValue(field, explicit[2])) {
            announce(`Set ${explicit[1]} to ${explicit[2]}.`, "success");
            return true;
          }
        } else if (fillElement(field, explicit[2])) {
          announce(`Filled ${explicit[1]}.`, "success");
          return true;
        }
      }
    }

    const freeform = command.match(/^(?:type|enter|write)\s+(.+)$/);
    if (!freeform) return false;
    const active = document.activeElement;
    const activeIsField = active && /^(INPUT|TEXTAREA)$/.test(active.tagName) && isVisible(active) && !voiceRoot.contains(active);
    const field = activeIsField ? active : firstExisting(["textarea:not([hidden])", "input[type=text]:not([hidden])", "input[type=email]:not([hidden])"]);
    if (!field) return false;
    fillElement(field, freeform[1]);
    announce("Filled the active field.", "success");
    return true;
  }

  function selectByVoice(command) {
    const match = command.match(/^(?:select|choose)\s+(.+?)(?:\s+(?:for|in)\s+(.+))?$/);
    if (!match) return false;
    const optionText = match[1];
    const field = match[2] ? findInput(match[2]) : document.querySelector("select:not([hidden])");
    if (!field || field.tagName !== "SELECT") return false;
    if (!setSelectValue(field, optionText)) return false;
    announce(`Selected ${optionText}.`, "success");
    return true;
  }

  function focusFieldByVoice(command) {
    const match = command.match(/^(?:focus|activate)\s+(?:the\s+)?(.+?)(?:\s+field)?$/);
    if (!match) return false;
    const field = findInput(match[1]);
    if (!field) return false;
    field.focus();
    announce(`Focused ${match[1]}.`, "success");
    return true;
  }

  function scrollToTarget(target) {
    const query = normalize(target);
    const candidates = [...document.querySelectorAll("h1, h2, h3, section, [aria-labelledby]")]
      .filter(element => isVisible(element));
    const targetElement = candidates.find(element => {
      const labelledBy = element.getAttribute("aria-labelledby");
      const label = labelledBy ? document.getElementById(labelledBy)?.textContent : "";
      return [element.textContent, element.id, label].filter(Boolean).some(text => normalize(text).includes(query));
    });
    if (!targetElement) return false;
    targetElement.scrollIntoView({ behavior: "smooth", block: "start" });
    announce(`Showing ${target}.`, "success");
    return true;
  }

  function execute(rawCommand) {
    const command = cleanCommand(rawCommand);
    if (!command) return false;
    state.lastCommand = command;
    setTranscript(rawCommand);

    if (/^(?:stop|cancel|end)\s+(?:listening|voice(?:\s+control)?)$/.test(command)) {
      stopListening();
      announce("Voice control stopped.");
      return true;
    }
    if (/^(?:close|hide)\s+(?:voice|voice\s+control|panel)$/.test(command)) {
      stopListening();
      setOpen(false);
      return true;
    }
    if (/^(?:help|show commands|what can i say|commands)$/.test(command)) {
      setOpen(true);
      announce("Try navigation, adding or completing tasks, filling fields, changing goals, or clicking any visible control.");
      return true;
    }
    if (/^(?:go )?back$|^previous page$/.test(command)) {
      window.history.back();
      return true;
    }
    if (/^(?:go )?forward$|^next page$/.test(command)) {
      window.history.forward();
      return true;
    }
    if (/^(?:refresh|reload)(?: the page)?$/.test(command)) {
      window.location.reload();
      return true;
    }
    if (/^scroll\s+(up|down|top|bottom)$/.test(command)) {
      const direction = command.match(/^scroll\s+(up|down|top|bottom)$/)[1];
      window.scrollTo({
        top: direction === "top" ? 0 : direction === "bottom" ? document.body.scrollHeight : window.scrollY + (direction === "down" ? window.innerHeight * .75 : -window.innerHeight * .75),
        behavior: "smooth"
      });
      announce(`Scrolled ${direction}.`, "success");
      return true;
    }

    const scrollTarget = command.match(/^scroll\s+to\s+(.+)$/);
    if (scrollTarget && scrollToTarget(scrollTarget[1])) return true;

    const statusRequest = /^(?:what(?:'s| is)|whats|tell me|read|show|check)\s+(?:my\s+)?(?:current\s+)?(?:water|hydration|routine|skill|skills|workout|challenge)?\s*(?:status|progress|goal|intake|completion)$/;
    if (statusRequest.test(command) && readStatus()) return true;

    if (handleDirectAction(command)) return true;

    const navigation = command.match(/^(?:go|open|visit|navigate|switch)\s+(?:to\s+)?(.+)$/);
    const directPage = navigation
      ? findPageTarget(navigation[1])
      : pageAliases.find(page => page.terms.some(term => command === term))?.key;
    if (directPage) return navigateTo(directPage);

    const shownPage = command.match(/^show(?:\s+me)?\s+(.+)$/);
    const shownPageKey = shownPage && findPageTarget(shownPage[1]);
    if (shownPageKey) return navigateTo(shownPageKey);

    if (/(?:rate|rating|star)/.test(command) && setRating(command)) return true;
    if (addSkillByVoice(command)) return true;
    if (editSkillByVoice(command)) return true;

    const skillDelete = command.match(/^(?:delete|remove)\s+skill\s+(.+)$/);
    if (skillDelete && clickListItemAction("#skillsContainer", skillDelete[1], "delete")) return true;

    const waterEntryDelete = command.match(/^(?:delete|remove)\s+(?:water\s+)?(?:history\s+)?(?:entry|record)(?:\s+(?:for|on))?\s+(.+)$/);
    if (waterEntryDelete && clickListItemAction("#historyList", waterEntryDelete[1], "delete")) return true;

    const routineHistoryDelete = command.match(/^(?:delete|remove)\s+(?:routine\s+)?progress\s+(?:for|on)\s+(.+)$/);
    if (routineHistoryDelete && clickListItemAction("#previousTable", routineHistoryDelete[1], "delete")) return true;

    const affirmationDelete = command.match(/^(?:delete|remove)\s+(?:the\s+)?affirmation\s+(.+)$/);
    if (affirmationDelete && clickListItemAction("#affirmationList", affirmationDelete[1], "delete")) return true;

    const taskDelete = command.match(/^(?:delete|remove)\s+(?:(daily|holiday)\s+)?task\s+(.+)$/);
    if (taskDelete && clickTaskAction(taskDelete[2], "delete" + (taskDelete[1] ? ` ${taskDelete[1]}` : ""))) return true;

    const taskMove = command.match(/^(?:move|shift)\s+(?:(daily|custom)\s+)?task\s+(.+?)\s+(up|down)$/);
    if (taskMove && clickTaskAction(taskMove[2], taskMove[3] + (taskMove[1] ? ` ${taskMove[1]}` : ""))) return true;

    const taskUncheck = command.match(/^(?:uncheck|untick|uncomplete|mark)\s+(?:off\s+)?(?:(daily|holiday)\s+)?task\s+(.+?)(?:\s+incomplete)?$/);
    if (taskUncheck && setTaskState(taskUncheck[2], false, taskUncheck[1])) return true;

    const taskComplete = command.match(/^(?:check|complete|finish|mark)\s+(?:off\s+)?(?:(daily|holiday)\s+)?(?:the\s+)?task\s+(.+)$/);
    if (taskComplete && setTaskState(taskComplete[2], true, taskComplete[1])) return true;

    const waterGoal = command.match(/^(?:set|change|make)\s+(?:my\s+)?(?:(?:water|hydration)\s+)?(?:goal|target)\s+(?:to|at)?\s*(.+)$/);
    if (waterGoal && document.getElementById("goalSelect")) {
      const goal = extractQuantity(waterGoal[1], 8);
      if (setSelectValue(document.getElementById("goalSelect"), String(goal))) {
        announce(`Water goal set to ${goal} glasses.`, "success");
        return true;
      }
    }

    if (/^(?:add|drink|log|record|increase)\b.*\bglass(?:es)?\b/.test(command) || /^(?:i\s+)?(?:drank|had)\b.*\bglass(?:es)?\b/.test(command)) {
      return addWater(extractQuantity(command));
    }
    if (/^(?:add|drink|have|log)\s+(?:a\s+)?(?:glass|drink|water|hydration)$/.test(command)) {
      return addWater(1);
    }
    if (/^(?:remove|subtract|take away)\b.*\bglass(?:es)?\b/.test(command)) {
      const button = document.getElementById("removeWaterBtn");
      if (button && isVisible(button)) {
        const amount = Math.max(1, Math.min(20, extractQuantity(command)));
        for (let index = 0; index < amount; index += 1) button.click();
        announce(`Removed ${amount} glass${amount === 1 ? "" : "es"}.`, "success");
        return true;
      }
    }

    const holidayTask = command.match(/^(?:add|create)\s+(?:a\s+)?holiday\s+task(?:\s+(?:called|named|to))?\s+(.+)$/);
    if (holidayTask && addText("#HolidayTaskInput", holidayTask[1], "#addHolidayTaskBtn", "holiday task")) return true;

    const affirmation = command.match(/^(?:add|write|create)\s+(?:an?\s+)?affirmation(?:\s+(?:called|saying|that says))?\s+(.+)$/);
    if (affirmation && addText("#affirmationInput", affirmation[1], "#addBtn", "affirmation")) return true;

    const task = command.match(/^(?:add|create)\s+(?:a\s+)?(?:daily\s+)?task(?:\s+(?:called|named|to))?\s+(.+)$/);
    if (task && addText("#customTaskInput", task[1], "#addCustomTaskBtn", "task")) return true;

    const answer = command.match(/^(?:answer|type answer|enter answer|my answer is)\s+(.+)$/);
    if (answer && addText("#answerInput", answer[1], null, "answer")) return true;

    const feedbackMessage = command.match(/^(?:write|enter|add)\s+(?:feedback|a feedback message|a message)(?:\s+(?:saying|that says|about))?\s+(.+)$/);
    if (feedbackMessage && addText("#message", feedbackMessage[1], null, "feedback message")) return true;

    const taskToComplete = command.match(/^(?:check|complete|finish|mark)\s+(?:off\s+)?(?:the\s+)?(?:task\s+)?(.+)$/);
    if (taskToComplete && !/^(?:day|history|workout|capacity)/.test(taskToComplete[1]) && checkTask(taskToComplete[1])) return true;

    const countCommand = command.match(/^(?:log|record|add)\s+(?:(\d+|[a-z]+)\s+)?(?:push\s*ups?|pushups?)(?:\s+(?:of|for)?\s*(\d+|[a-z]+))?$/);
    if (countCommand) {
      const count = extractQuantity(countCommand[1] || countCommand[2] || command, 0);
      const capacityInput = document.getElementById("pushupCount");
      if (capacityInput) {
        fillElement(capacityInput, String(count));
        return clickSelector(['[data-action="add-record"]'], "Push-up record added.");
      }
      const pendingInput = [...document.querySelectorAll(".count-input")].find(input => isVisible(input) && !input.closest(".done") && !input.disabled);
      if (pendingInput) {
        fillElement(pendingInput, String(count));
        const button = pendingInput.closest(".day")?.querySelector("[data-day]");
        if (button) {
          clickElement(button);
          announce("Push-up challenge day recorded.", "success");
          return true;
        }
      }
    }

    if (/^(?:complete|finish|mark)\s+(?:the\s+)?day$/.test(command)) {
      return clickSelector(["#completeDayBtn", '[data-action="complete-day"]'], "Day completed.");
    }
    if (/^(?:view|show)\s+(?:my\s+)?(?:water\s+)?history$/.test(command)) {
      return clickSelector(["#viewWaterHistoryBtn", "#viewHistoryBtn"], "Showing history.");
    }
    if (/^(?:save|store)\s+(?:this\s+)?workout$/.test(command)) return clickSelector(["#saveBtn"], "Workout saved.");
    if (/^(?:generate|create)\s+(?:a\s+)?workout$/.test(command)) return clickSelector(["#generateWorkoutBtn"], "Workout generated.");
    if (/^(?:start|begin)\s+(?:a\s+)?(?:dictation|practice|session)$/.test(command)) return clickSelector(["#startButton"], "Practice started.");
    if (/^(?:repeat|say)\s+(?:the\s+)?(?:word|question|current\s+word)$/.test(command)) return clickSelector(["#repeatButton"], "Repeating the word.");
    if (/^(?:check|submit)\s+(?:my\s+)?answer$/.test(command)) return clickSelector(["#checkButton"], "Checking your answer.");
    if (/^(?:restart|start over)\s+(?:dictation|practice|session)?$/.test(command)) return clickSelector(["#restartButton"], "Practice restarted.");

    const setName = command.match(/^(?:set|change)\s+(?:my\s+)?name\s+(?:to|as)\s+(.+)$/);
    if (setName) {
      const input = firstExisting(["#profileName", "#registerName", "#name"]);
      if (fillElement(input, setName[1])) {
        announce("Name filled in.", "success");
        return true;
      }
    }

    const genericFill = fillByVoice(command);
    if (genericFill) return true;

    const genericSelect = selectByVoice(command);
    if (genericSelect) return true;

    const focusField = focusFieldByVoice(command);
    if (focusField) return true;

    const clickCommand = command.match(/^(?:click|press|tap|activate|use)\s+(.+)$/);
    if (clickCommand) {
      const element = findButton(clickCommand[1]);
      if (element) {
        clickElement(element);
        announce(`Activated ${clickCommand[1]}.`, "success");
        return true;
      }
    }

    announce(`I couldn't find an action for “${rawCommand}”. Say “help” for examples.`, "error");
    return false;
  }

  function stopListening() {
    if (state.recognition) state.recognition.stop();
    setListening(false);
  }

  function startListening() {
    setOpen(true);
    if (!SpeechRecognition) {
      announce("Voice recognition is not supported in this browser. Try Chrome or Edge on localhost or HTTPS.", "error");
      return false;
    }
    if (state.listening) {
      stopListening();
      announce("Voice control stopped.");
      return false;
    }

    const recognition = new SpeechRecognition();
    state.recognition = recognition;
    recognition.lang = navigator.language || "en-IN";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setListening(true);
    recognition.onresult = event => {
      let interim = "";
      let finalText = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const text = event.results[index][0].transcript;
        if (event.results[index].isFinal) finalText += text;
        else interim += text;
      }
      if (interim) setTranscript(interim);
      if (finalText) {
        setTranscript(finalText);
        execute(finalText);
      }
    };
    recognition.onerror = event => {
      const messages = {
        "not-allowed": "Microphone access is blocked. Allow microphone access and try again.",
        "service-not-allowed": "Voice recognition is unavailable for this page.",
        "no-speech": "I didn’t hear anything. Try again.",
        network: "Voice recognition needs a network connection."
      };
      announce(messages[event.error] || "Voice recognition stopped. Try again.", "error");
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
      state.recognition = null;
    };

    try {
      setTranscript("Listening for your command…");
      recognition.start();
      return true;
    } catch (error) {
      announce("Voice recognition could not start. Try again.", "error");
      setListening(false);
      return false;
    }
  }

  function createVoiceControl() {
    voiceRoot.id = "mindmirrorVoiceControl";
    voiceRoot.className = "voice-control";
    voiceRoot.setAttribute("aria-label", "Voice control");
    voiceRoot.innerHTML = `
      <button class="voice-control__trigger" type="button" data-voice-trigger aria-expanded="false" aria-controls="mindmirrorVoicePanel" aria-label="Start voice control" title="Use voice control">
        <span class="voice-control__mic" aria-hidden="true">●</span>
        <span data-voice-trigger-label>Voice control</span>
      </button>
      <section class="voice-control__panel" id="mindmirrorVoicePanel" data-voice-panel hidden aria-labelledby="mindmirrorVoiceTitle">
        <div class="voice-control__header">
          <div>
            <p class="voice-control__eyebrow">Hands-free mode</p>
            <h2 id="mindmirrorVoiceTitle">Control MindMirror by voice</h2>
          </div>
          <button class="voice-control__close" type="button" data-voice-close aria-label="Close voice control">×</button>
        </div>
        <p class="voice-control__status" data-voice-status role="status" aria-live="polite">Ready when you are.</p>
        <div class="voice-control__transcript" data-voice-transcript aria-live="polite">Your words will appear here</div>
        <button class="voice-control__listen" type="button" data-voice-listen>Start listening</button>
        <div class="voice-control__examples">
          <strong>Try saying</strong>
          <span>“Go to routine”</span>
          <span>“Add two glasses” or “set goal to ten”</span>
          <span>“Add a task called meditate”</span>
          <span>“Mark meditate complete”</span>
          <span>“Fill message with I feel great”</span>
          <span>“Click view history”</span>
        </div>
        <span class="voice-control__live" data-voice-live aria-live="polite"></span>
      </section>`;

    document.body.appendChild(voiceRoot);
    voiceRoot.querySelector("[data-voice-trigger]").addEventListener("click", () => {
      if (state.listening) {
        stopListening();
        announce("Voice control stopped.");
      } else {
        startListening();
      }
    });
    voiceRoot.querySelector("[data-voice-listen]").addEventListener("click", startListening);
    voiceRoot.querySelector("[data-voice-close]").addEventListener("click", () => {
      stopListening();
      setOpen(false);
    });
    document.addEventListener("keydown", event => {
      if (event.altKey && event.key.toLowerCase() === "v") {
        event.preventDefault();
        startListening();
      }
    });
  }

  window.MindMirrorVoice = {
    startListening,
    stopListening,
    execute,
    open() {
      setOpen(true);
    }
  };

  if (document.body) createVoiceControl();
  else document.addEventListener("DOMContentLoaded", createVoiceControl, { once: true });
})();
