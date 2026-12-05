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
    const history = [questions[0]];

    function button(label, className, onClick) {
      const control = document.createElement("button");
      control.type = "button";
      control.className = className;
      control.textContent = label;
      control.addEventListener("click", onClick);
      return control;
    }

    function render(moveFocus) {
      const current = history.at(-1);
      const step = steps.get(current);
      const heading = document.createElement("h3");
      heading.tabIndex = -1;
      heading.className = "guide-yn-panel__heading";
      heading.textContent = step ? step.prompt : "次にすること";
      panel.replaceChildren(heading);

      if (step) {
        const choices = document.createElement("div");
        choices.className = "guide-yn-panel__choices";
        step.answers.forEach(({ label, destination }, index) => {
          const className = index === 0 ? "guide-yn-answer guide-yn-answer--yes" : "guide-yn-answer";
          choices.append(button(label, className, () => {
            history.push(destination);
            render(true);
          }));
        });
        panel.append(choices);
      } else {
        const description = document.createElement("p");
        description.className = "guide-yn-panel__result";
        description.textContent = current.description;
        panel.append(description, current.source.cloneNode(true));
        if (current.reading) {
          const recommendation = document.createElement("div");
          recommendation.className = "guide-yn-panel__recommendation";
          const label = document.createElement("p");
          label.className = "guide-yn-panel__reading-label";
          label.textContent = "次に読む";
          recommendation.append(label, current.reading.cloneNode(true));
          if (current.readingNote) recommendation.append(current.readingNote.cloneNode(true));
          panel.append(recommendation);
        }
      }

      if (history.length > 1) {
        const navigation = document.createElement("div");
        navigation.className = "guide-yn-panel__navigation";
        navigation.append(button("戻る", "guide-yn-control", () => {
          history.pop();
          render(true);
        }));
        if (history.length > 2) {
          navigation.append(button("最初から", "guide-yn-control", () => {
            history.length = 1;
            render(true);
          }));
        }
        panel.append(navigation);
      }

      if (moveFocus) heading.focus();
    }

    render(false);
    diagram.hidden = true;
    figure.append(panel);
  }
})();
