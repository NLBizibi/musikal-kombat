const assert = require("node:assert/strict");
const { test } = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const racine = path.join(__dirname, "..");

// Exécuter le vrai server.js avec des sockets et une horloge simulés.
// Aucun port réseau, extrait audio ni délai de 45 secondes n'est nécessaire.
function creerSimulation() {
    const moduleCombo = { exports: {} };
    vm.runInNewContext(fs.readFileSync(path.join(racine, "modules/combo.js"), "utf8"), {
        module: moduleCombo
    });

    const sockets = new Set();
    const timers = new Map();
    let connexion;
    let id = 0;
    let idTimer = 0;
    const copie = valeur => valeur === undefined ? undefined : JSON.parse(JSON.stringify(valeur));

    class Socket {
        constructor() {
            this.id = String(++id);
            this.handlers = new Map();
            this.messages = [];
            sockets.add(this);
            connexion(this);
        }
        on(event, handler) { this.handlers.set(event, handler); }
        emit(event, data) { this.messages.push({ event, data: copie(data) }); }
        envoyer(event, data) { this.handlers.get(event)(data); }
        dernier(event) { return this.messages.filter(m => m.event === event).at(-1)?.data; }
        deconnecter() {
            sockets.delete(this);
            this.envoyer("disconnect");
        }
    }

    class ServeurSocket {
        on(event, fn) {
            assert.equal(event, "connection");
            connexion = fn;
        }
        emit(event, data) {
            for (const socket of sockets) socket.emit(event, data);
        }
    }

    const express = Object.assign(() => ({ use() {} }), { static() {} });
    const dependances = {
        path,
        crypto: { randomInt: () => 123456 },
        express,
        http: { createServer: () => ({ listen() {} }) },
        "socket.io": { Server: ServeurSocket },
        "./modules/combo": moduleCombo.exports
    };

    vm.runInNewContext(fs.readFileSync(path.join(racine, "server.js"), "utf8"), {
        require: nom => {
            assert.ok(Object.hasOwn(dependances, nom), nom);
            return dependances[nom];
        },
        __dirname: racine,
        console: { log() {}, warn() {} },
        setInterval: fn => { timers.set(++idTimer, fn); return idTimer; },
        clearInterval: timer => timers.delete(timer)
    });

    function animateur() {
        const socket = new Socket();
        socket.envoyer("authentifier-animateur", "123456");
        assert.ok(socket.dernier("authentification-animateur-reussie"));
        return socket;
    }
    function equipe(nom) {
        const socket = new Socket();
        socket.envoyer("inscription-equipe", nom);
        assert.equal(socket.dernier("inscription-validee").nom, nom);
        return socket;
    }
    function ecouler(secondes = 45) {
        for (let i = 0; i < secondes; i++) {
            for (const fn of [...timers.values()]) fn();
        }
    }
    return { animateur, equipe, ecouler, timers };
}

const etat = socket => socket.dernier("combo-reponses-correction");
const note = (socket, nom) => etat(socket).reponses.find(e => e.nomEquipe === nom);
const score = (socket, nom) => socket.dernier("scores")[nom].score;
function corriger(socket, nomEquipe, points, reponse = note(socket, nomEquipe).reponse) {
    socket.envoyer("combo-corriger", { nomEquipe, numero: etat(socket).numero, points, reponse });
}

test("Correction pendant le chrono, renvoi identique, modification et note obsolète", () => {
    const jeu = creerSimulation();
    const host = jeu.animateur();
    const a = jeu.equipe("Acabra");
    const b = jeu.equipe("Grumpies");
    host.envoyer("test-combo");
    host.envoyer("demarrer-morceau-combo");

    assert.equal(etat(host).total, 2);
    assert.equal(etat(host).corrigees, 0);
    corriger(host, "Acabra", 0);
    assert.equal(note(host, "Acabra").points, null);

    a.envoyer("combo-reponse", "Réponse A");
    corriger(host, "Acabra", 2);
    assert.equal(note(host, "Acabra").points, 2);
    assert.equal(etat(host).corrigees, 1);
    assert.equal(score(a, "Acabra"), 0);

    a.envoyer("combo-reponse", "Réponse A");
    assert.equal(note(host, "Acabra").points, 2);

    a.envoyer("combo-reponse", "Réponse B");
    assert.equal(note(host, "Acabra").aRevoir, true);
    assert.equal(note(host, "Acabra").points, null);
    assert.equal(etat(host).corrigees, 0);
    corriger(host, "Acabra", 2, "Réponse A");
    assert.equal(note(host, "Acabra").points, null);
    corriger(host, "Acabra", 1);

    b.envoyer("combo-reponse", "Réponse C");
    b.envoyer("combo-corriger", {
        nomEquipe: "Grumpies", numero: 1, points: 2, reponse: "Réponse C"
    });
    assert.equal(note(host, "Grumpies").points, null);
    corriger(host, "Grumpies", 0);
    assert.equal(etat(host).corrigees, 2);

    host.envoyer("combo-morceau-suivant");
    assert.equal(etat(host).numero, 1);
    assert.equal(etat(host).reponsesOuvertes, true);
    assert.equal(a.dernier("combo-reponses-correction"), undefined);
    assert.equal(b.dernier("combo-reponses-correction"), undefined);
    assert.equal(score(a, "Acabra"), 0);

    jeu.ecouler();
    assert.equal(etat(host).reponsesOuvertes, false);
    assert.equal(etat(host).toutesCorrigees, true);
    assert.equal(score(a, "Acabra"), 1);
    corriger(host, "Acabra", 2);
    corriger(host, "Acabra", 2);
    assert.equal(score(a, "Acabra"), 2);
    host.envoyer("combo-morceau-suivant");
    assert.equal(host.dernier("combo-morceau-prepare").numero, 2);
});

test("Reconnexions équipe et animateur, note zéro et arrivée tardive", () => {
    const jeu = creerSimulation();
    let host = jeu.animateur();
    let a = jeu.equipe("Acabra");
    jeu.equipe("Grumpies");
    host.envoyer("test-combo");
    host.envoyer("demarrer-morceau-combo");
    a.envoyer("combo-reponse", "Réponse A");
    corriger(host, "Acabra", 2);
    jeu.ecouler(10);
    host.deconnecter();
    host = jeu.animateur();
    assert.equal(host.dernier("combo-demarre").temps, 35);
    assert.equal(note(host, "Acabra").points, 2);
    a.deconnecter();
    a = jeu.equipe("Acabra");
    a.envoyer("combo-reponse", "Réponse A");
    assert.equal(note(host, "Acabra").points, 2);

    jeu.ecouler(35);
    assert.equal(score(host, "Acabra"), 2);
    a.deconnecter();
    a = jeu.equipe("Acabra");
    assert.equal(a.dernier("inscription-validee").score, 2);
    host.deconnecter();
    host = jeu.animateur();
    assert.equal(note(host, "Acabra").points, 2);
    assert.equal(etat(host).corrigees, 1);

    jeu.equipe("Nouvelle équipe");
    assert.equal(etat(host).total, 3);
    corriger(host, "Grumpies", 2);
    assert.equal(note(host, "Grumpies").points, null);
    corriger(host, "Grumpies", 0);
    corriger(host, "Nouvelle équipe", 0);
    assert.equal(etat(host).toutesCorrigees, true);
    assert.equal(score(host, "Acabra"), 2);
});

test("25 équipes, bonus de série, morceau final et remise à zéro", () => {
    const jeu = creerSimulation();
    const host = jeu.animateur();
    const equipes = Array.from({ length: 25 }, (_, i) => jeu.equipe("Equipe " + i));
    host.envoyer("test-combo");

    for (let morceau = 1; morceau <= 10; morceau++) {
        host.envoyer("demarrer-morceau-combo");
        equipes.forEach((equipe, i) => {
            equipe.envoyer("combo-reponse", "Réponse " + i);
            corriger(host, "Equipe " + i, 2);
        });
        assert.equal(etat(host).corrigees, 25);
        assert.equal(etat(host).numero, morceau);
        jeu.ecouler();
        assert.equal(score(host, "Equipe 0"), morceau * 2 + Math.max(0, morceau - 2));
        host.envoyer("combo-morceau-suivant");
    }

    assert.equal(host.dernier("manche-terminee"), "combo");
    assert.equal(etat(host).terminee, true);
    corriger(host, "Equipe 0", 0);
    assert.equal(score(host, "Equipe 0"), 28);
    host.envoyer("combo-morceau-suivant");
    assert.equal(host.messages.filter(m => m.event === "manche-terminee").length, 1);

    host.envoyer("modifier-score", { nomEquipe: "Equipe 0", modification: 1 });
    host.envoyer("test-combo");
    assert.equal(score(host, "Equipe 0"), 1);
    host.envoyer("demarrer-morceau-combo");
    assert.equal(etat(host).corrigees, 0);
    equipes[0].envoyer("combo-reponse", "Autre réponse");
    corriger(host, "Equipe 0", 2);
    jeu.ecouler();
    assert.equal(score(host, "Equipe 0"), 3);

    host.envoyer("demarrer-partie");
    assert.equal(score(host, "Equipe 0"), 0);
    host.envoyer("test-combo");
    assert.equal(score(host, "Equipe 0"), 0);
    assert.equal(jeu.timers.size, 0);
});
