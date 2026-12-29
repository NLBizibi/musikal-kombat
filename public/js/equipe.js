const socket = io();
const zoneInscription = document.getElementById("zoneInscription");
const formInscription = document.getElementById("formInscription");
const nomEquipeInput = document.getElementById("nomEquipeInput");
const boutonInscription = document.getElementById("boutonInscription");
const statusInscription = document.getElementById("statusInscription");
const interfaceEquipe = document.getElementById("interfaceEquipe");
const changerEquipe = document.getElementById("changerEquipe");
const scoreEquipe = document.getElementById("scoreEquipe");
const statusEquipe = document.getElementById("statusEquipe");
const questionEquipe = document.getElementById("questionEquipe");
const propositionsEquipe = document.getElementById("propositionsEquipe");
const score = document.getElementById("score");
const chronoEquipe = document.getElementById("chronoEquipe");
const nomEquipeDisplay = document.getElementById("nomEquipe");
const boutonBuzzer = document.getElementById("boutonBuzzer");
const zoneCombo = document.getElementById("zoneCombo");
const formCombo = document.getElementById("formCombo");
const reponseCombo = document.getElementById("reponseCombo");
const boutonEnvoyerCombo = document.getElementById("boutonEnvoyerCombo");
const numeroMorceauCombo = document.getElementById("numeroMorceauCombo");
const statusCombo = document.getElementById("statusCombo");
const chronoCombo = document.getElementById("chronoCombo");
const zoneQcmEquipe = document.getElementById("zoneQcmEquipe");
const zoneSprintEquipe = document.getElementById("zoneSprintEquipe");

let comboOuvert = false;

function afficherMancheEquipe(manche) {
    zoneQcmEquipe.hidden = manche !== "qcm";
    zoneSprintEquipe.hidden = manche !== "sprint";
    zoneCombo.hidden = manche !== "combo";
}

function definirSaisieCombo(ouverte) {
    comboOuvert = ouverte;
    reponseCombo.disabled = !ouverte;
    boutonEnvoyerCombo.disabled = !ouverte;
}

let nomEquipe = null;

interfaceEquipe.style.display = "none";
scoreEquipe.style.display = "none";


socket.on("connect", () => {
    console.log("Équipe connectée au serveur");
    const nomSauvegarde = localStorage.getItem("musikalKombatEquipe");
    if (nomSauvegarde) {
        console.log(
            "Tentative de reconnexion avec " +
            nomSauvegarde
        );
        socket.emit(
            "inscription-equipe",
            nomSauvegarde
        );
    }
});


socket.on("disconnect", () => {
    definirSaisieCombo(false);
    console.log("Équipe déconnectée du serveur");

    if (nomEquipe !== null) {
        statusEquipe.textContent = "⚠️ Connexion perdue. Reconnexion en cours...";
    } 
    else {
        statusInscription.textContent = "Connexion au serveur perdue.";
    }
});


formInscription.addEventListener("submit",(event) => {
        event.preventDefault();
        const nomSaisi = nomEquipeInput.value.trim();
        if (nomSaisi.length < 2) {
            statusInscription.textContent =
                "Le nom doit contenir au moins 2 caractères.";
            return;
        }

        boutonInscription.disabled = true;
        statusInscription.textContent = "Inscription en cours...";
        socket.emit("inscription-equipe",nomSaisi);
    }
);


socket.on("inscription-validee", (donnees) => {
    nomEquipe = donnees.nom;
    afficherMancheEquipe(donnees.manche);
    localStorage.setItem("musikalKombatEquipe", nomEquipe);
    nomEquipeDisplay.textContent = donnees.nom;
    score.textContent = donnees.score;
    zoneInscription.style.display = "none";
    interfaceEquipe.style.display = "block";
    scoreEquipe.style.display = "block";
    if (!donnees.partieEnCours) {
        statusEquipe.textContent = "Équipe inscrite ! En attente de la partie...";
    }
    else if (donnees.peutRepondre === false) {
        if (donnees.reconnexion) {
            statusEquipe.textContent =
                "Reconnexion réussie. Vous répondrez à la prochaine question.";
        } else {
            statusEquipe.textContent =
                "Vous rejoignez la partie en cours. Vous répondrez à la prochaine question.";
        }
    }
    else if (donnees.reconnexion) {
        statusEquipe.textContent = "Reconnexion réussie.";
    }
    else {
        statusEquipe.textContent = "Vous rejoignez la partie en cours !";
    }
        console.log("Équipe inscrite : " + donnees.nom);
    if (donnees.manche === "sprint") {
        boutonBuzzer.disabled = false;
    } 
    else {
        boutonBuzzer.disabled = true;
    }
});

socket.on( "inscription-refusee", (message) => {
        statusInscription.textContent = message;
        boutonInscription.disabled = false;
        zoneInscription.style.display = "block";
        interfaceEquipe.style.display = "none";
        scoreEquipe.style.display = "none";
    }
);

changerEquipe.addEventListener("click", () => {

    const confirmation = confirm(
        "Voulez-vous quitter cette équipe et choisir un nouveau nom ?"
    );

    if (!confirmation) {
        return;
    }

    // Supprimer le nom mémorisé sur cet appareil
    localStorage.removeItem("musikalKombatEquipe");

    // Recharger la page
    window.location.reload();
});

socket.on("partie-demarree", () => {
        statusEquipe.textContent =
            "La partie est en cours !";
    }
);

socket.on("nouvelle-question", (question) => {
    if (question.manche !== "sprint") {
        boutonBuzzer.disabled = true;
    }

    const attendre = question.peutRepondre === false;

    console.log("Question " + question.numero + " / " + question.total);
    statusEquipe.textContent = question.enAttente
        ? "En attente du lancement de la question…"
        : attendre
            ? "Question en cours : vous répondrez à la suivante."
            : "À vous de jouer !";
    questionEquipe.textContent = question.texte;
    propositionsEquipe.innerHTML = "";
    if (question.enAttente) return;

    for (let i = 0; i < question.reponses.length; i++) {
        const bouton = document.createElement("button");
        bouton.textContent = question.reponses[i];
        bouton.disabled = attendre;

        bouton.addEventListener("click", () => {
            socket.emit("reponse-equipe", i);
            for (let j = 0; j < propositionsEquipe.children.length; j++) {
                propositionsEquipe.children[j].disabled = true;
            }

            statusEquipe.textContent = "Réponse envoyée...";
        });

        propositionsEquipe.appendChild(bouton);
    }
});


socket.on("resultat-reponse", (resultat) => {
    if (resultat.bonne) {
        statusEquipe.textContent = "✅ Bonne réponse !";
    } 
    else {
        statusEquipe.textContent = "❌ Mauvaise réponse !";
    }
});

socket.on("score", (nouveauScore) => {
        score.textContent = nouveauScore;
});

socket.on("scores", (scores) => {
        if (nomEquipe !== null && scores[nomEquipe]) {
            score.textContent =
                scores[nomEquipe].score;
        }
    }
);

socket.on("chrono", (temps) => {
        chronoEquipe.textContent =
            temps + " s";
    }
);

socket.on("qcm-attente-question-suivante", () => {
    for (const bouton of propositionsEquipe.children) bouton.disabled = true;
});

socket.on("temps-ecoule", () => {
        statusEquipe.textContent = "⏱️ Temps écoulé !";
    }
);

socket.on("manche-changee", (manche) => {
    afficherMancheEquipe(manche);
    definirSaisieCombo(false);

    console.log("Manche changee reçue : ", manche);
    if (manche === "sprint") {
        boutonBuzzer.disabled = false;
        statusEquipe.textContent = "🔴 SPRINT : à vous de jouer !";
    } else {
        boutonBuzzer.disabled = true;
    }
});

socket.on("buzzer-gagnant", (nomEquipeGagnante) => {
    console.log("BUZZER-GAGNANT reçu :", nomEquipeGagnante);
    console.log("Mon équipe :", nomEquipe);
    boutonBuzzer.disabled = true;

    if (nomEquipe === nomEquipeGagnante) {
        statusEquipe.textContent = "🔴 Vous avez buzzé !";
    } 
    else {
        statusEquipe.textContent = "🔴 " + nomEquipeGagnante + " a buzzé !";
    }
});

socket.on("buzzer-rearme", (equipesEliminees) => {
    if (equipesEliminees.includes(nomEquipe)) {
        boutonBuzzer.disabled = true;
        statusEquipe.textContent = "❌ Mauvaise réponse. Vous êtes éliminés pour ce morceau.";
    } 
    else {
        boutonBuzzer.disabled = false;
        statusEquipe.textContent = "🔴 Mauvaise réponse adverse : vous pouvez buzzer !";
    }
});

socket.on("nouveau-morceau-sprint", (morceau) => {
    boutonBuzzer.disabled = false;
    statusEquipe.textContent = "🔴 Morceau " + morceau.numero + " / " + morceau.total + " : prêt à buzzer !";
});

socket.on("manche-terminee", (manche) => {
    if (manche === "sprint") {
        boutonBuzzer.disabled = true;
        statusEquipe.textContent = "Sprint terminé ! En attente de la manche suivante...";
    }
});

socket.on("partie-terminee", () => {
    statusEquipe.textContent = "La partie est terminée !";
    questionEquipe.textContent = "";
    propositionsEquipe.innerHTML = "";
    chronoEquipe.textContent = "—";
    chronoCombo.textContent = "—";
    afficherMancheEquipe(null);
});

boutonBuzzer.addEventListener("click", () => {
    boutonBuzzer.disabled = true;
    socket.emit("buzzer");
});

// COMBO : préparation d'un morceau

socket.on("combo-morceau-prepare", (morceau) => {

    boutonBuzzer.disabled = true;

    numeroMorceauCombo.textContent =
        "Morceau " + morceau.numero + " / " + morceau.total;

    reponseCombo.value = "";
    definirSaisieCombo(false);

    chronoCombo.textContent = morceau.temps + " s";
    statusCombo.textContent = "En attente du lancement...";
    statusEquipe.textContent = "🥊 Combo : préparez-vous !";
});


// COMBO : ouverture des réponses

socket.on("combo-demarre", (donnees) => {
    numeroMorceauCombo.textContent = "Morceau " + donnees.numero + " / 10";
    definirSaisieCombo(true);

    chronoCombo.textContent = donnees.temps + " s";
    statusCombo.textContent = "Saisissez votre réponse !";
});

// COMBO : chronomètre
socket.on("combo-chrono", (temps) => {
    chronoCombo.textContent = temps + " s";
});


// COMBO : envoyer ou modifier sa réponse

formCombo.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!comboOuvert || !socket.connected) {
        return;
    }
    const reponse = reponseCombo.value.trim();
    if (reponse.length === 0) {
        return;
    }
    socket.emit("combo-reponse", reponse);
    statusCombo.textContent = "Envoi en cours...";
});

// COMBO : confirmation du serveur

socket.on("combo-reponse-enregistree", (donnees) => {
    statusCombo.textContent =
        "✅ Réponse enregistrée pour le morceau " +
        donnees.numero +
        ". Vous pouvez encore la modifier.";
});

// COMBO : fermeture des réponses
socket.on("combo-temps-ecoule", () => {
    definirSaisieCombo(false);
    chronoCombo.textContent = "0 s";
    statusCombo.textContent =
        "⏱️ Temps écoulé ! Réponse verrouillée.";
    statusEquipe.textContent =
        "En attente de la correction de l'animateur.";
});