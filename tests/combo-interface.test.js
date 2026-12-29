const assert = require("node:assert/strict");
const { test } = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

test("Interface Combo : états, sélection, compteur et cartes stables", () => {
    // DOM minimal simulé : tester les interactions sans navigateur.
    class Element {
        constructor() {
            this.children = [];
            this.dataset = {};
            this.style = {};
            this.attributes = {};
            this.handlers = {};
            this.disabled = false;
        }
        set innerHTML(value) { this.children = []; }
        addEventListener(event, fn) { this.handlers[event] = fn; }
        setAttribute(name, value) { this.attributes[name] = value; }
        appendChild(el) { this.children.push(el); el.parent = this; }
        append(...elements) { elements.forEach(el => this.appendChild(el)); }
        remove() { this.parent.children = this.parent.children.filter(el => el !== this); }
        querySelector() { return new Element(); }
        click() { if (!this.disabled) this.handlers.click?.(); }
    }

    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, new Element());
            return elements.get(id);
        },
        createElement: () => new Element()
    };
    const handlers = new Map();
    const emissions = [];
    const socket = {
        connected: true,
        on: (event, fn) => handlers.set(event, fn),
        emit: (event, data) => emissions.push({ event, data })
    };
    const source = fs.readFileSync(path.join(__dirname, "../public/js/animateur.js"), "utf8");
    vm.runInNewContext(source, {
        document,
        io: () => socket,
        console: { log() {} },
        sessionStorage: { setItem() {} }
    });
    const recevoir = (event, data) => handlers.get(event)(data);
    const el = id => document.getElementById(id);

    recevoir("combo-morceau-prepare", { numero: 1, total: 10, temps: 45 });
    recevoir("combo-demarre", { numero: 1, temps: 45 });

    const donnees = {
        numero: 1,
        terminee: false,
        reponsesOuvertes: true,
        corrigees: 0,
        total: 25,
        toutesCorrigees: false,
        reponses: Array.from({ length: 25 }, (_, i) => ({
            nomEquipe: "Équipe " + i,
            reponse: i === 0 ? "Réponse A" : "",
            points: null,
            aRevoir: false
        }))
    };
    recevoir("combo-reponses-correction", donnees);
    const liste = el("listeReponsesCombo");
    assert.equal(liste.children.length, 25);
    const carte = liste.children[0];
    const boutons = carte.children[3].children;
    const boutonsSansReponse = liste.children[1].children[3].children;
    assert.equal(boutonsSansReponse[0].disabled, true);
    boutons[2].click();
    assert.equal(emissions.at(-1).event, "combo-corriger");
    assert.equal(emissions.at(-1).data.reponse, "Réponse A");

    donnees.reponses[0].points = 2;
    donnees.corrigees = 1;
    recevoir("combo-reponses-correction", donnees);
    assert.equal(liste.children[0], carte);
    assert.equal(carte.dataset.etat, "corrigee");
    assert.equal(boutons[2].attributes["aria-pressed"], "true");
    assert.equal(el("progressionCorrectionsCombo").textContent, "1 / 25 équipes corrigées");

    // Une modification invalide le marquage : la carte ne change pas de place.
    donnees.reponses[0].reponse = "Réponse B";
    donnees.reponses[0].points = null;
    donnees.reponses[0].aRevoir = true;
    donnees.corrigees = 0;
    recevoir("combo-reponses-correction", donnees);
    assert.equal(liste.children[0], carte);
    assert.equal(carte.dataset.etat, "a-revoir");
    assert.match(carte.children[2].textContent, /à revoir/);
    assert.equal(boutons[2].attributes["aria-pressed"], "false");
    boutons[1].click();
    assert.equal(emissions.at(-1).data.reponse, "Réponse B");

    // Après le chrono, une absence de réponse ne peut valoir que zéro.
    donnees.reponsesOuvertes = false;
    recevoir("combo-reponses-correction", donnees);
    assert.equal(boutonsSansReponse[0].disabled, false);
    assert.equal(boutonsSansReponse[1].disabled, true);

    donnees.reponses.forEach(equipe => { equipe.points = 0; equipe.aRevoir = false; });
    donnees.corrigees = 25;
    donnees.toutesCorrigees = true;
    recevoir("combo-reponses-correction", donnees);
    assert.equal(boutonsSansReponse[0].attributes["aria-pressed"], "true");
    assert.equal(el("morceauSuivantCombo").disabled, false);
    assert.equal(el("progressionCorrectionsCombo").textContent, "25 / 25 équipes corrigées");

    donnees.reponsesOuvertes = true;
    recevoir("combo-reponses-correction", donnees);
    assert.equal(el("morceauSuivantCombo").disabled, true);
    donnees.reponsesOuvertes = false;
    donnees.terminee = true;
    recevoir("combo-reponses-correction", donnees);
    assert.equal(el("morceauSuivantCombo").disabled, true);
    assert.equal(boutons[2].disabled, true);

    recevoir("combo-morceau-prepare", { numero: 2, total: 10, temps: 45 });
    assert.equal(liste.children.length, 0);
    // Un instantané retardé d'un ancien morceau doit être ignoré.
    recevoir("combo-reponses-correction", donnees);
    assert.equal(liste.children.length, 0);
});
