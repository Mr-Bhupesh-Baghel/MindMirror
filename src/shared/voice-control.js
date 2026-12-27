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
    twenty: 20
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
    return normalize(value).replace(/^(?:hey\s+)?mind\s+mirror\s+/, "").trim();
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
    const numeric = text.match(/\b\d+\b/);
    if (numeric) return Number(numeric[0]);
    const word = text.split(" ").find(token => Object.prototype.hasOwnProperty.call(numberWords, token));
    return word ? numberWords[word] : fallback;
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
    const candidates = [...document.querySelectorAll("button, [role=button], a")]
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
    const rows = [...document.querySelectorAll(".task-item")].filter(isVisible);
    const row = rows.find(item => normalize(item.textContent).includes(query));
    const checkbox = row?.querySelector("input[type=checkbox]");
    if (!checkbox) return false;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change", { bubbles: true }));
    announce(`Marked ${query} complete.`, "success");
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
    const button = document.querySelector(buttonSelector);
    if (button) button.click();
    announce(`Added ${noun}.`, "success");
    return true;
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
      announce("Try: go to routine, add a glass, add task, or click view history.");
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

    const navigation = command.match(/^(?:go|open|show|visit|navigate|switch)\s+(?:to\s+)?(.+)$/);
    const directPage = navigation
      ? findPageTarget(navigation[1])
      : pageAliases.find(page => page.terms.some(term => command === term))?.key;
    if (directPage) return navigateTo(directPage);

    const waterGoal = command.match(/^(?:set|change)\s+(?:my\s+)?(?:water|hydration)\s+goal\s+(?:to\s+)?(.+)$/);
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

    const clickCommand = command.match(/^(?:click|press|activate|select)\s+(.+)$/);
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
          <span>“Add two glasses”</span>
          <span>“Add a task called meditate”</span>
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
