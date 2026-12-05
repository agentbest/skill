(() => {
  function getPath(path, questionsById) {
    const next = path.querySelector(".guide-yn-next");
    if (next) return questionsById.get(next.hash.slice(1));

    const description = path.querySelector("span");
    const source = path.querySelector(".guide-yn-source");
    if (!description || !source) return undefined;
    const reading = path.querySelector(".guide-yn-reading");
    const readingNote = path.querySelector(".guide-yn-reading-note");
    return { description: description.textContent.trim(), source, reading, readingNote };
  }

  for (const figure of document.querySelectorAll(".guide-diagram--yes-no")) {
    const diagram = figure.querySelector(":scope > ol");
    if (!diagram) continue;
    const questions = [...diagram.children];
    if (!questions.length) continue;

    const questionsById = new Map(questions.map((question) => [question.id, question]));
    const steps = new Map();
    for (const question of questions) {
      const prompt = question.querySelector(".guide-yn-question");
      const paths = question.querySelectorAll(".guide-yn-paths > div");
      if (!prompt || paths.length !== 2) continue;
      const answers = [...paths].map((path) => ({
        label: path.querySelector("b")?.textContent.trim(),
        destination: getPath(path, questionsById),
      }));
      if (answers.every(({ label, destination }) => label && destination)) {
        steps.set(question, { prompt: prompt.textContent.trim(), answers });
      }
    }
    if (steps.size !== questions.length) continue;

    const panel = document.createElement("div");
    panel.className = "guide-yn-panel";
    const historyKey = `${location.pathname}:${questions[0].id}`;
    const journey = [questions[0]];
    const selections = [];

    function select(index) {
      const answer = steps.get(journey.at(-1))?.answers[index];
      if (!answer) return false;
      selections.push(index);
      journey.push(answer.destination);
      return true;
    }

    function restoreSelections() {
      journey.length = 1;
      selections.length = 0;
      const entry = window.history.state?.guideBranch?.[historyKey];
      const saved = Array.isArray(entry) ? entry : entry?.answers;
      if (!Array.isArray(saved)) return;
      for (const index of saved.slice(0, questions.length)) {
        if ((index !== 0 && index !== 1) || !select(index)) break;
      }
    }

    function saveSelections(returnToResult = false) {
      const state = window.history.state;
      try {
        window.history.replaceState({
          ...state,
          guideBranch: {
            ...state?.guideBranch,
            [historyKey]: { answers: [...selections], returnToResult },
          },
        }, "");
      } catch {
        // Interactive navigation still works if history updates are unavailable.
      }
    }

    function button(label, className, onClick) {
      const control = document.createElement("button");
      control.type = "button";
      control.className = className;
      control.textContent = label;
      control.addEventListener("click", onClick);
      return control;
    }

    function render(moveFocus) {
      const current = journey.at(-1);
      const step = steps.get(current);
      const heading = document.createElement("h3");
      heading.tabIndex = -1;
      heading.className = "guide-yn-panel__heading";
      heading.textContent = step ? step.prompt : "次にすること";
      panel.replaceChildren(heading);

      if (step) {
        const choices = document.createElement("div");
        choices.className = "guide-yn-panel__choices";
        step.answers.forEach(({ label }, index) => {
          const className = index === 0 ? "guide-yn-answer guide-yn-answer--yes" : "guide-yn-answer";
          choices.append(button(label, className, () => {
            select(index);
            saveSelections();
            render(true);
          }));
        });
        panel.append(choices);
      } else {
        const selected = steps.get(journey.at(-2)).answers[selections.at(-1)];
        const response = document.createElement("p");
        response.className = "guide-yn-panel__response";
        response.textContent = `選んだ回答　${selected.label}`;
        const description = document.createElement("p");
        description.className = "guide-yn-panel__result";
        description.textContent = current.description;
        panel.append(response, description, current.source.cloneNode(true));
        if (current.reading) {
          const recommendation = document.createElement("div");
          recommendation.className = "guide-yn-panel__recommendation";
          const label = document.createElement("p");
          label.className = "guide-yn-panel__reading-label";
          label.textContent = "次に読む";
          const readingLink = current.reading.cloneNode(true);
          readingLink.addEventListener("click", (event) => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
                event.ctrlKey || event.shiftKey || event.altKey) return;
            saveSelections(true);
          });
          recommendation.append(label, readingLink);
          if (current.readingNote) recommendation.append(current.readingNote.cloneNode(true));
          panel.append(recommendation);
        }
      }

      if (selections.length) {
        const navigation = document.createElement("div");
        navigation.className = "guide-yn-panel__navigation";
        navigation.append(button("戻る", "guide-yn-control", () => {
          journey.pop();
          selections.pop();
          saveSelections();
          render(true);
        }));
        if (selections.length > 1) {
          navigation.append(button("最初から", "guide-yn-control", () => {
            journey.length = 1;
            selections.length = 0;
            saveSelections();
            render(true);
          }));
        }
        panel.append(navigation);
      }

      if (moveFocus) heading.focus();
    }

    restoreSelections();
    render(false);
    diagram.hidden = true;
    figure.append(panel);
    window.addEventListener("popstate", () => {
      if (window.history.state?.guideBranch?.[historyKey]) {
        restoreSelections();
        render(false);
      }
    });
    window.addEventListener("pageshow", (event) => {
      const navigation = performance.getEntriesByType("navigation")[0];
      if (!event.persisted && navigation?.type !== "back_forward") return;
      if (!window.history.state?.guideBranch?.[historyKey]?.returnToResult) return;
      if (steps.has(journey.at(-1))) return;

      // Let the browser finish restoring its own scroll position first.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        panel.querySelector(".guide-yn-panel__heading")?.scrollIntoView({
          block: "start",
          behavior: "instant",
        });
      }));
    });
  }
})();
