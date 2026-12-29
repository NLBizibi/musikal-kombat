const socket = io();

const zoneConnexionAnimateur =
    document.getElementById("zoneConnexionAnimateur");
const zoneControleAnimateur =
    document.getElementById("controleAnimateur");
const formConnexionAnimateur =
    document.getElementById("formConnexionAnimateur");
const codeAnimateurInput =
    document.getElementById("codeAnimateur");
const boutonConnexionAnimateur =
    formConnexionAnimateur.querySelector("button[type='submit']");
const statusConnexionAnimateur =
    document.getElementById("statusConnexionAnimateur");
const zoneQcmAnimateur =
    document.getElementById("zoneQcmAnimateur");
const zoneSprintAnimateur =
    document.getElementById("zoneSprintAnimateur");
const zoneComboAnimateur =
    document.getElementById("zoneComboAnimateur");

let codeAnimateur = null;

const boutonNouvellePartie =
    document.getElementById("nouvellePartie");
const statusAnimateur =
    document.getElementById("statusAnimateur");
const questionAnimateur =
    document.getElementById("question");
const numeroQuestion =
    document.getElementById("numeroQuestion");
const chrono =
    document.getElementById("chrono");
const equipesDisplay =
    document.getElementById("equipesDisplay");
const mancheAnimateur =
    document.getElementById("manche");
const boutonMancheSuivante =
    document.getElementById("mancheSuivante");
const boutonBonneReponseSprint =
    document.getElementById("bonneReponseSprint");
const boutonMauvaiseReponseSprint =
    document.getElementById("mauvaiseReponseSprint");
const boutonTestSprint =
    document.getElementById("testSprint");
const boutonTestCombo = document.getElementById("testCombo");
const morceauSprintAnimateur =
    document.getElementById("morceauSprintAnimateur");
const reponseSprintAnimateur =
    document.getElementById("reponseSprintAnimateur");
const audioSprint =
    document.getElementById("audioSprint");
const boutonLancerAudioSprint =
    document.getElementById("lancerAudioSprint");
const boutonPersonneNeTrouveSprint =
    document.getElementById("personneNeTrouveSprint");
const boutonAfficherClassement =
    document.getElementById("afficherClassement");
const boutonQuestionSuivanteQcm =
    document.getElementById("questionSuivanteQcm");
const audioQcm = 
    document.getElementById("lecteur-qcm");
const boutonLancerAudioQcm =
    document.getElementById("lancerAudioQcm");
const infosCombo = document.getElementById("infosCombo");
const morceauComboAnimateur =
    document.getElementById("morceauComboAnimateur");
const chronoComboAnimateur =
    document.getElementById("chronoComboAnimateur");
const boutonLancerMorceauCombo =
    document.getElementById("lancerMorceauCombo");
const statusComboAnimateur =
    document.getElementById("statusComboAnimateur");
const correctionCombo =
    document.getElementById("correctionCombo");
const listeReponsesCombo =
    document.getElementById("listeReponsesCombo");
const morceauSuivantCombo =
    document.getElementById("morceauSuivantCombo");
const progressionCorrectionsCombo = document.getElementById("progressionCorrectionsCombo");
const lignesCombo = new Map();

let classementAffiche = false;

function afficherMancheAnimateur(manche) {
    zoneQcmAnimateur.hidden = manche !== "qcm";
    zoneSprintAnimateur.hidden = manche !== "sprint";
    zoneComboAnimateur.hidden = manche !== "combo";
}

boutonAfficherClassement.addEventListener("click", () => {
    classementAffiche = !classementAffiche;

    socket.emit(
        "affichage-classement",
        classementAffiche
    );

    boutonAfficherClassement.textContent =
        classementAffiche
            ? "🎮 Revenir au jeu"
            : "🏆 Afficher le classement";
});

boutonTestSprint.addEventListener("click", () => {
    socket.emit("test-sprint");
});

boutonTestCombo.addEventListener("click", () => {
    socket.emit("test-combo");
});

let listeEquipes = [];

boutonNouvellePartie.disabled = true;
boutonMancheSuivante.disabled = true;

socket.on("connect", () => {
    console.log("Connecté au serveur");

    const codeSauvegarde = sessionStorage.getItem(
        "musikalKombatAnimateur"
    );

    if (codeSauvegarde) {
        codeAnimateur = codeSauvegarde;
        statusConnexionAnimateur.textContent =
            "Connexion à la partie...";
        socket.emit(
            "authentifier-animateur",
            codeAnimateur
        );
    }
});

socket.on("disconnect", () => {
    console.log("Déconnecté du serveur");
});

formConnexionAnimateur.addEventListener("submit", (event) => {
    event.preventDefault();

    codeAnimateur = codeAnimateurInput.value.trim();
    if (!codeAnimateur) {
        return;
    }

    boutonConnexionAnimateur.disabled = true;
    statusConnexionAnimateur.textContent =
        "Vérification du code...";

    socket.emit("authentifier-animateur", codeAnimateur);
});

socket.on("authentification-animateur-reussie", () => {
    sessionStorage.setItem(
        "musikalKombatAnimateur",
        codeAnimateur
    );
    zoneConnexionAnimateur.style.display = "none";
    zoneControleAnimateur.style.display = "block";
    boutonConnexionAnimateur.disabled = false;
    console.log("Accès animateur accordé");
});

socket.on("authentification-animateur-echec", (echec) => {
    sessionStorage.removeItem("musikalKombatAnimateur");
    codeAnimateur = null;
    codeAnimateurInput.value = "";
    zoneConnexionAnimateur.style.display = "block";
    zoneControleAnimateur.style.display = "none";
    boutonConnexionAnimateur.disabled = false;
    statusConnexionAnimateur.textContent = echec.message;
    codeAnimateurInput.focus();
});

socket.on("role-animateur-retire", (information) => {
    sessionStorage.removeItem("musikalKombatAnimateur");
    codeAnimateur = null;
    codeAnimateurInput.value = "";
    zoneControleAnimateur.style.display = "none";
    zoneConnexionAnimateur.style.display = "block";
    boutonConnexionAnimateur.disabled = false;
    statusConnexionAnimateur.textContent = information.raison;
    console.warn("Rôle animateur retiré :", information.raison);
});

socket.on("action-refusee", (refus) => {
    console.warn("Action refusée par le serveur :", refus);
});

socket.on("manche-changee", (manche) => {

    mancheAnimateur.textContent =
        "Manche : " + manche.toUpperCase();

    statusAnimateur.textContent =
        "Manche " + manche.toUpperCase();

    afficherMancheAnimateur(manche);

    if (manche !== "combo") {
        boutonLancerMorceauCombo.disabled = true;
    }
});

socket.on("manche-terminee", (manche) => {
    console.log( "Manche terminée :", manche);
    statusAnimateur.textContent = "Manche " + manche.toUpperCase() + " terminée";
    boutonMancheSuivante.disabled = false;
});

socket.on("liste-equipes", (equipes) => {
    console.log("Liste des équipes reçue :", equipes);
    listeEquipes = equipes;
    afficherEquipes();
    boutonNouvellePartie.disabled =
        listeEquipes.length === 0;
});

socket.on("partie-demarree", () => {
    statusAnimateur.textContent = "La partie est en cours !";
    boutonMancheSuivante.disabled = false;
});

socket.on("nouvelle-question", (question) => {
    mancheAnimateur.textContent = "Manche : " + question.manche.toUpperCase();
    numeroQuestion.textContent = "Question " + question.numero + " / " + question.total;
    questionAnimateur.textContent = question.texte;
    boutonLancerAudioQcm.disabled = false;

    // Charger l'extrait correspondant à la question
    audioQcm.pause();
    audioQcm.src = "/audio/qcm/qcm" + question.numero + ".mp3";
    audioQcm.load();

    console.log("Audio QCM chargé :", audioQcm.src);
});

socket.on("qcm-attente-question-suivante", () => {
    boutonQuestionSuivanteQcm.disabled = false;
});

boutonQuestionSuivanteQcm.addEventListener("click", () => {
    boutonQuestionSuivanteQcm.disabled = true;

    socket.emit("question-suivante-qcm");
});

socket.on("chrono", (temps) => {
    chrono.textContent =
        temps + " s";
});

socket.on("morceau-sprint-animateur", (morceau) => {
    console.log("Morceau reçu par animateur :", morceau);
    morceauSprintAnimateur.textContent =
        "Morceau Sprint " +
        morceau.numero +
        " / " +
        morceau.total;

    reponseSprintAnimateur.textContent =
        morceau.artiste +
        " — " +
        morceau.titre;
    
    audioSprint.src = morceau.audio;
    audioSprint.load();

    boutonPersonneNeTrouveSprint.disabled = false;
});

socket.on("buzzer-gagnant", (nomEquipe) => {
    audioSprint.pause();
    boutonPersonneNeTrouveSprint.disabled = true;

    statusAnimateur.textContent ="🔴 BUZZ : " + nomEquipe;

    boutonBonneReponseSprint.disabled = false;
    boutonMauvaiseReponseSprint.disabled = false;

    console.log(
        "Équipe ayant buzzé :",
        nomEquipe
    );
});

socket.on("buzzer-rearme", () => {
    if (!audioSprint.ended) {
        audioSprint.play();
    }
    boutonPersonneNeTrouveSprint.disabled = false;
});

boutonLancerAudioSprint.addEventListener("click", () => {
    console.log("Source Sprint :", audioSprint.src);

    audioSprint.currentTime = 0;

    audioSprint.play().catch((erreur) => {
        console.error("Erreur lecture Sprint :", erreur);
    });
});

boutonBonneReponseSprint.addEventListener("click", () => {
    boutonBonneReponseSprint.disabled = true;
    boutonMauvaiseReponseSprint.disabled = true;

    socket.emit("validation-sprint", true);
});

boutonMauvaiseReponseSprint.addEventListener("click", () => {
    boutonBonneReponseSprint.disabled = true;
    boutonMauvaiseReponseSprint.disabled = true;

    socket.emit("validation-sprint", false);
});

boutonPersonneNeTrouveSprint.addEventListener("click", () => {
    audioSprint.pause();
    boutonPersonneNeTrouveSprint.disabled = true;

    socket.emit("sprint-personne-ne-trouve");
});

socket.on("scores", (scores) => {
    for (let i = 0; i < listeEquipes.length; i++) {
        const equipe =
            listeEquipes[i];
        if (scores[equipe.nom]) {
            equipe.score = scores[equipe.nom].score;
        }
    }

    afficherEquipes();
});

socket.on("partie-terminee", () => {
    statusAnimateur.textContent = "La partie est terminée !";
    questionAnimateur.textContent = "";
    numeroQuestion.textContent = "Partie terminée";
    chrono.textContent = "—";
    boutonMancheSuivante.disabled = true;
    afficherMancheAnimateur(null);
});

boutonNouvellePartie.addEventListener("click", () => {
    socket.emit("demarrer-partie");
    statusAnimateur.textContent = "La partie est en cours !";
});

boutonMancheSuivante.addEventListener("click", () => {
    boutonMancheSuivante.disabled = true;
    socket.emit("passer-manche-suivante");
});

boutonLancerAudioQcm.addEventListener("click", () => {
    boutonLancerAudioQcm.disabled = true;
    socket.emit("demarrer-question-qcm");
});

socket.on("qcm-question-demarree", () => {
    audioQcm.currentTime = 0;

    audioQcm.play().catch((erreur) => {
        console.warn("Lecture audio impossible :", erreur.message);
    });
});

// Correction Combo : les états affichés sont confirmés par le serveur.
socket.on("combo-morceau-prepare", (morceau) => {
    morceauSuivantCombo.disabled = true;
    correctionCombo.style.display = "none";
    listeReponsesCombo.innerHTML = "";
    lignesCombo.clear();
    progressionCorrectionsCombo.textContent = "";
    morceauComboAnimateur.dataset.numero = morceau.numero;
    morceauComboAnimateur.textContent = "Morceau " + morceau.numero + " / " + morceau.total;
    chronoComboAnimateur.textContent = morceau.temps + " s";
    boutonLancerMorceauCombo.disabled = false;
    statusComboAnimateur.textContent = "Morceau prêt. En attente du lancement.";
});

boutonLancerMorceauCombo.addEventListener("click", () => {
    if (!socket.connected) return;
    boutonLancerMorceauCombo.disabled = true;
    socket.emit("demarrer-morceau-combo");
});

socket.on("combo-demarre", (donnees) => {
    boutonLancerMorceauCombo.disabled = true;
    chronoComboAnimateur.textContent = donnees.temps + " s";
    statusComboAnimateur.textContent = "Réponses ouvertes !";
});

socket.on("combo-chrono", (temps) => {
    chronoComboAnimateur.textContent = temps + " s";
});

socket.on("combo-temps-ecoule", () => {
    boutonLancerMorceauCombo.disabled = true;
    chronoComboAnimateur.textContent = "0 s";
    statusComboAnimateur.textContent = "Temps écoulé. Réponses verrouillées.";
});

socket.on("combo-reponses-correction", (donnees) => {
    if (donnees.numero !== Number(morceauComboAnimateur.dataset.numero)) return;

    correctionCombo.style.display = "block";
    boutonLancerMorceauCombo.disabled = true;
    statusComboAnimateur.textContent = donnees.terminee
        ? "Combo terminé !"
        : donnees.reponsesOuvertes
            ? "Réponses ouvertes — correction en direct."
            : "Temps écoulé — correction finale.";

    const noms = new Set(donnees.reponses.map(equipe => equipe.nomEquipe));
    for (const [nom, carte] of lignesCombo) {
        if (!noms.has(nom)) {
            carte.ligne.remove();
            lignesCombo.delete(nom);
        }
    }

    // Conserver l'ordre et les éléments existants : les cartes ne sautent pas
    // d'une position à l'autre pendant que l'animateur clique.
    for (const equipe of donnees.reponses) {
        actualiserCarteCombo(equipe, donnees);
    }

    progressionCorrectionsCombo.textContent =
        donnees.corrigees + " / " + donnees.total + " équipes corrigées";
    morceauSuivantCombo.disabled = donnees.reponsesOuvertes ||
        !donnees.toutesCorrigees || donnees.terminee;
});

morceauSuivantCombo.addEventListener("click", () => {
    if (!socket.connected) return;
    morceauSuivantCombo.disabled = true;
    socket.emit("combo-morceau-suivant");
});

function actualiserCarteCombo(equipe, donnees) {
    let carte = lignesCombo.get(equipe.nomEquipe);

    if (!carte) {
        const ligne = document.createElement("article");
        ligne.className = "carteCorrectionCombo";
        const nom = document.createElement("h4");
        nom.textContent = equipe.nomEquipe;
        const reponse = document.createElement("p");
        reponse.className = "texteReponseCombo";
        const etat = document.createElement("p");
        etat.className = "etatCorrectionCombo";
        const conteneur = document.createElement("div");
        conteneur.className = "boutonsCorrectionCombo";

        carte = { ligne, reponse, etat, boutons: [], texte: "" };
        for (const points of [0, 1, 2]) {
            const bouton = document.createElement("button");
            bouton.type = "button";
            bouton.textContent = points + (points === 2 ? " pts" : " pt");
            bouton.setAttribute("aria-label", equipe.nomEquipe + " : " + bouton.textContent);
            bouton.addEventListener("click", () => {
                if (!socket.connected) return;
                socket.emit("combo-corriger", {
                    nomEquipe: equipe.nomEquipe,
                    numero: Number(morceauComboAnimateur.dataset.numero),
                    points,
                    reponse: carte.texte
                });
            });
            carte.boutons.push(bouton);
            conteneur.appendChild(bouton);
        }

        ligne.append(nom, reponse, etat, conteneur);
        listeReponsesCombo.appendChild(ligne);
        lignesCombo.set(equipe.nomEquipe, carte);
    }

    const corrigee = [0, 1, 2].includes(equipe.points);
    carte.texte = equipe.reponse;
    carte.reponse.textContent = equipe.reponse || "Aucune réponse";
    carte.ligne.dataset.etat = corrigee ? "corrigee" :
        equipe.aRevoir ? "a-revoir" : equipe.reponse || !donnees.reponsesOuvertes
            ? "a-corriger" : "attente";

    carte.etat.textContent = corrigee
        ? "✓ Corrigée — " + equipe.points + (equipe.points === 2 ? " pts" : " pt")
        : equipe.aRevoir ? "↻ Réponse modifiée — à revoir"
        : equipe.reponse || !donnees.reponsesOuvertes ? "À corriger"
        : "En attente de réponse";

    carte.boutons.forEach((bouton, points) => {
        bouton.setAttribute("aria-pressed", String(corrigee && equipe.points === points));
        bouton.disabled = donnees.terminee ||
            (!equipe.reponse && (donnees.reponsesOuvertes || points !== 0));
    });
}

function afficherEquipes() {
    equipesDisplay.innerHTML = "";

    for (let i = 0; i < listeEquipes.length; i++) {
        const equipe = listeEquipes[i];

        const ligne = document.createElement("p");

        const infos = document.createElement("span");
        infos.textContent =
            equipe.nom +
            " : " +
            equipe.score +
            " point(s) - " +
            (equipe.connectee ? "connectée" : "déconnectée");

        const boutonPlus = document.createElement("button");
        boutonPlus.textContent = "+1";
        boutonPlus.addEventListener("click", () => {
            socket.emit("modifier-score", {
                nomEquipe: equipe.nom,
                modification: 1
            });
        });

        const boutonMoins = document.createElement("button");
        boutonMoins.textContent = "−1";
        boutonMoins.addEventListener("click", () => {
            socket.emit("modifier-score", {
                nomEquipe: equipe.nom,
                modification: -1
            });
        });

        ligne.appendChild(infos);
        ligne.appendChild(boutonPlus);
        ligne.appendChild(boutonMoins);

        // Suppression réservée aux équipes déconnectées
        if (!equipe.connectee) {
            const boutonSupprimer = document.createElement("button");
            boutonSupprimer.textContent = "🗑️ Supprimer";

            boutonSupprimer.addEventListener("click", () => {
                const confirmation = confirm(
                    `Supprimer définitivement l'équipe ${equipe.nom} ?`
                );

                if (!confirmation) {
                    return;
                }

                socket.emit("supprimer-equipe", equipe.nom);
            });

            ligne.appendChild(boutonSupprimer);
        }
        equipesDisplay.appendChild(ligne);
    }
}
