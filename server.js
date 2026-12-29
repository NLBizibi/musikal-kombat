const path = require("path");
const crypto = require("crypto");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const {
    enregistrerReponse,
    enregistrerCorrection,
    reponsesCombo,
    correctionsCombo,
    calculerScoreFinalCombo
} = require("./modules/combo");

const app = express();
const serveur = http.createServer(app);
const io = new Server(serveur);

// Un nouveau code est généré à chaque lancement et affiché en console.
// Aucun secret n'est stocké dans le dépôt.
const CODE_ANIMATEUR = String(
    crypto.randomInt(0, 1000000)
).padStart(6, "0");

const ROLE_SPECTATEUR = "spectateur";
const ROLE_EQUIPE = "equipe";
const ROLE_ANIMATEUR = "animateur";
const MAX_TENTATIVES_ANIMATEUR = 5;

let socketAnimateur = null;

app.use(express.static(path.join(__dirname, "public")));


const questions = [
    {
        // Black Horse and the Cherry Tree
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["KT Tunstall", "Duffy", "Amy Macdonald", "Norah Jones"],
        bonneReponse: 0
    },
    {
        // I Love to Love
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["Gloria Gaynor", "Donna Summer", "Tina Charles", "Amii Stewart"],
        bonneReponse: 2
    },
    {
        // C'est comme ça
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["Niagara", "Les Rita Mitsouko", "Lio", "Les Négresses Vertes"],
        bonneReponse: 1
    },
    {
        // Lovefool
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["The Cranberries", "Sixpence None the Richer", "The Corrs", "The Cardigans"],
        bonneReponse: 3
    },
    {
        // I Follow Rivers
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["Robyn", "Lykke Li", "Ellie Goulding", "Lana Del Rey"],
        bonneReponse: 1
    },
    {
        // Le coup de soleil
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["Richard Cocciante", "Frédéric François", "Michel Fugain", "Alain Chamfort"],
        bonneReponse: 0
    },
    {
        // Don't Leave Me This Way
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["Erasure", "Bronski Beat", "Pet Shop Boys", "The Communards"],
        bonneReponse: 3
    },
    {
        // Mauvais rêves
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["Pomme", "Louane", "Hoshi", "Suzane"],
        bonneReponse: 2
    },
    {
        // Shiny Happy People
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["R.E.M.", "The Cure", "U2", "The B-52's"],
        bonneReponse: 0
    },
    {
        // Shut Up and Dance
        texte: "Quel artiste interprète ce morceau ?",
        reponses: ["Imagine Dragons", "Walk the Moon", "OneRepublic", "American Authors"],
        bonneReponse: 1
    }
];

const morceauxSprint = [
  {
    titre: "Pour le plaisir",
    artiste: "Herbert Léonard",
    source: "audio/sprint/sprint1.mp3"
  },
  {
    titre: "Roi",
    artiste: "Bilal Hassani",
    source: "audio/sprint/sprint2.mp3"
  },
  {
    titre: "Angels",
    artiste: "Robbie Williams",
    source: "audio/sprint/sprint3.mp3"
  },
  {
    titre: "Toutes les femmes sont belles",
    artiste: "Frank Michael",
    source: "audio/sprint/sprint4.mp3"
  },
  {
    titre: "When Love Takes Over",
    artiste: "Kelly Rowland",
    source: "audio/sprint/sprint5.mp3"
  }
];

const equipes = {};

let indiceQuestion = 0;
let partieEnCours = false;
let questionEnCours = false;
let chrono = null;
let tempsRestant = 30;
let premiereBonneReponse = null;
let equipeBuzzee = null;
let equipesElimineesSprint = [];
let morceauSprint = null;
let questionPrete = false;
const nombreMorceauxSprint = morceauxSprint.length;

// État de la manche Combo
const nombreMorceauxCombo = 10;
let morceauCombo = 0;
let chronoCombo = null;
let tempsRestantCombo = 45;
let reponsesOuvertesCombo = false;
let morceauComboDemarre = false;
let comboTermine = false;
const equipesComboARevoir = new Set();

// Total des points Combo déjà ajoutés au classement général
const pointsComboAppliques = {};

// Manche actuellement jouée
let mancheActuelle = "qcm";

const ordreManches = [
    "qcm",
    "sprint",
    "combo",
    "uppercut"
];

function envoyerMorceauSprintAnimateur(destinataire = socketAnimateur) {
    const morceau = morceauxSprint[morceauSprint - 1];

    console.log("Morceau Sprint envoyé :", morceau);

    // La réponse du morceau ne doit jamais être diffusée aux équipes.
    if (destinataire) {
        destinataire.emit("morceau-sprint-animateur", {
            numero: morceauSprint,
            total: nombreMorceauxSprint,
            titre: morceau.titre,
            artiste: morceau.artiste,
            audio: morceau.source
        });
    }
}

function morceauSuivantSprint() {
    morceauSprint++;
    if (morceauSprint > nombreMorceauxSprint) {
        terminerManche();
        return;
    }

    equipeBuzzee = null;
    equipesElimineesSprint = [];

    console.log("Sprint - morceau " + morceauSprint + " / " + nombreMorceauxSprint); 

    io.emit("nouveau-morceau-sprint", {
        numero: morceauSprint,
        total: nombreMorceauxSprint
    });
    envoyerMorceauSprintAnimateur();
}

function passerMancheSuivante() {

    if (mancheActuelle === "combo" && !comboTermine) {
        return;
    }

    const indiceManche =
        ordreManches.indexOf(mancheActuelle);

    if (indiceManche === -1) {
        return;
    }

    if (indiceManche >= ordreManches.length - 1) {
        console.log("Dernière manche atteinte.");
        return;
    }

    mancheActuelle =
        ordreManches[indiceManche + 1];

    console.log(
        "Passage à la manche :",
        mancheActuelle
    );

    equipeBuzzee = null;
    if (mancheActuelle === "sprint") {
        morceauSprint = 1;
        equipesElimineesSprint = [];

        io.emit("nouveau-morceau-sprint", {
            numero: morceauSprint,
            total: nombreMorceauxSprint
        });

        envoyerMorceauSprintAnimateur();
    }

    io.emit("manche-changee", mancheActuelle);

    if (mancheActuelle === "combo") {
        reinitialiserCombo(true);
        morceauCombo = 1;
        io.emit("scores", equipes);
        preparerMorceauCombo();
    }
}

function exigerAnimateur(socket, evenement) {
    if (socket.role === ROLE_ANIMATEUR) {
        return true;
    }

    console.warn(
        `Événement "${evenement}" refusé : rôle ${socket.role}.`
    );
    socket.emit("action-refusee", {
        evenement,
        raison: "Cette action est réservée à l'animateur."
    });
    return false;
}

function estEquipeAutorisee(socket, nomEquipe) {
    return (
        socket.role === ROLE_EQUIPE &&
        socket.nomEquipe === nomEquipe &&
        !!equipes[nomEquipe] &&
        equipes[nomEquipe].socketId === socket.id &&
        equipes[nomEquipe].connectee
    );
}

function detacherEquipe(socket) {
    const nomEquipe = socket.nomEquipe;
    if (!nomEquipe) {
        return;
    }
    socket.nomEquipe = null;

    const equipe = equipes[nomEquipe];
    if (!equipe || equipe.socketId !== socket.id) {
        return;
    }

    equipe.socketId = null;
    equipe.connectee = false;

    // Conserver aRepondu : une équipe peut reprendre avant la fin du chrono.
    // Le chronomètre clôt la question si une équipe reste absente.

    io.emit("liste-equipes", creerListeEquipes());
}

function envoyerEtatAnimateur(socket) {
    socket.emit("liste-equipes", creerListeEquipes());
    socket.emit("scores", equipes);
    socket.emit("manche-changee", mancheActuelle);

    if (!partieEnCours) {
        return;
    }

    if (mancheActuelle === "qcm") {
        if (questionEnCours) {
            const question = questions[indiceQuestion];
            socket.emit("nouvelle-question", {
                manche: mancheActuelle,
                numero: indiceQuestion + 1,
                total: questions.length,
                texte: question.texte,
                reponses: question.reponses
            });
            socket.emit("chrono", tempsRestant);
            if (!questionPrete) {
                socket.emit("qcm-question-demarree");
            }
        } else {
            socket.emit("qcm-attente-question-suivante");
        }
    }

    if (mancheActuelle === "sprint") {
        socket.emit("nouveau-morceau-sprint", {
            numero: morceauSprint,
            total: nombreMorceauxSprint
        });
        envoyerMorceauSprintAnimateur(socket);
    }

    if (mancheActuelle === "combo") {
        socket.emit("combo-morceau-prepare", {
            numero: morceauCombo,
            total: nombreMorceauxCombo,
            temps: tempsRestantCombo
        });
        if (reponsesOuvertesCombo) {
            socket.emit("combo-demarre", {
                numero: morceauCombo,
                temps: tempsRestantCombo
            });
        } else if (morceauComboDemarre) {
            socket.emit("combo-temps-ecoule", { numero: morceauCombo });
        }
        if (morceauComboDemarre) {
            envoyerReponsesCombo(socket);
        }
        if (comboTermine) {
            socket.emit("manche-terminee", "combo");
        }
    }
}

function envoyerEtatEquipe(socket) {
    socket.emit("manche-changee", mancheActuelle);

    if (mancheActuelle === "qcm") {
        if (!questionEnCours) {
            return;
        }

        const question = questions[indiceQuestion];
        socket.emit("nouvelle-question", {
            manche: mancheActuelle,
            numero: indiceQuestion + 1,
            total: questions.length,
            texte: question.texte,
            reponses: questionPrete ? [] : question.reponses,
            enAttente: questionPrete,
            // Conserver le droit de réponse de cette équipe.
            peutRepondre: !equipes[socket.nomEquipe].aRepondu
        });
        socket.emit("chrono", tempsRestant);
        return;
    }

    if (mancheActuelle === "sprint") {
        socket.emit("nouveau-morceau-sprint", {
            numero: morceauSprint,
            total: nombreMorceauxSprint
        });

        if (equipeBuzzee !== null) {
            socket.emit("buzzer-gagnant", equipeBuzzee);
        } else if (equipesElimineesSprint.length > 0) {
            socket.emit("buzzer-rearme", equipesElimineesSprint);
        }
        return;
    }

    if (mancheActuelle === "combo") {
        if (morceauCombo < 1) {
            return;
        }

        socket.emit("combo-morceau-prepare", {
            numero: morceauCombo,
            total: nombreMorceauxCombo,
            temps: tempsRestantCombo
        });

        if (reponsesOuvertesCombo) {
            socket.emit("combo-demarre", {
                numero: morceauCombo,
                temps: tempsRestantCombo
            });
        } else if (morceauComboDemarre) {
            // Une reconnexion ne doit jamais modifier une correction.
            socket.emit("combo-temps-ecoule", {
                numero: morceauCombo
            });
        }
    }
}

io.on("connection", (socket) => {
    console.log("Un appareil vient de se connecter");
    socket.role = ROLE_SPECTATEUR;
    socket.tentativesAnimateur = 0;

    socket.emit(
        "liste-equipes",
        creerListeEquipes()
    );

    socket.on("authentifier-animateur", (code) => {
        if (typeof code !== "string") {
            socket.emit("authentification-animateur-echec", {
                message: "Code animateur invalide."
            });
            return;
        }

        if (socket.tentativesAnimateur >= MAX_TENTATIVES_ANIMATEUR) {
            socket.emit("authentification-animateur-echec", {
                message: "Trop de tentatives. Rechargez la page pour réessayer."
            });
            return;
        }

        if (code.trim() !== CODE_ANIMATEUR) {
            socket.tentativesAnimateur++;
            socket.emit("authentification-animateur-echec", {
                message: "Code animateur incorrect."
            });
            console.warn("Authentification animateur refusée.");
            return;
        }

        socket.tentativesAnimateur = 0;

        // Un même appareil ne peut pas être à la fois animateur et équipe.
        detacherEquipe(socket);

        if (socketAnimateur && socketAnimateur.id !== socket.id) {
            const ancienAnimateur = socketAnimateur;
            ancienAnimateur.role = ROLE_SPECTATEUR;
            ancienAnimateur.emit("role-animateur-retire", {
                raison: "Un autre appareil a pris le contrôle de la partie."
            });
            console.log("Reprise du contrôle par un autre animateur.");
        }

        socket.role = ROLE_ANIMATEUR;
        socketAnimateur = socket;

        socket.emit("authentification-animateur-reussie", {
            reussi: true
        });
        console.log("Animateur authentifié.");

        envoyerEtatAnimateur(socket);
    });

    socket.on("passer-manche-suivante", () => {
        if (!exigerAnimateur(socket, "passer-manche-suivante")) {
            return;
        }
        if (!partieEnCours) {
        return;
        }
        passerMancheSuivante();
    });

    socket.on("inscription-equipe", (nomEquipe) => {
        if (socket.role === ROLE_ANIMATEUR) {
            socket.emit(
                "inscription-refusee",
                "L'animateur ne peut pas s'inscrire comme équipe."
            );
            return;
        }

        if (socket.nomEquipe) {
            socket.emit(
                "inscription-refusee",
                "Cet appareil est déjà inscrit. Utilisez « Changer d'équipe »."
            );
            return;
        }

        if (typeof nomEquipe !== "string") {
            socket.emit(
                "inscription-refusee",
                "Nom d'équipe invalide."
            );
            return;
        }
        nomEquipe = nomEquipe.trim();
        if (nomEquipe.length < 2) {
            socket.emit(
                "inscription-refusee",
                "Le nom doit contenir au moins 2 caractères."
            );
            return;
        }   

        if (nomEquipe.length > 20) {
            socket.emit(
                "inscription-refusee",
                "Le nom doit contenir au maximum 20 caractères."
            );

            return;
        }

        if (
            equipes[nomEquipe] &&
            equipes[nomEquipe].socketId !== null &&
            equipes[nomEquipe].socketId !== socket.id
        ) {
            socket.emit(
                "inscription-refusee",
                "Ce nom d'équipe est déjà utilisé."
            );

            return;
        }

        const equipeExistait = !!equipes[nomEquipe];

        socket.nomEquipe = nomEquipe;
        socket.role = ROLE_EQUIPE;

        if (!equipes[nomEquipe]) {

            equipes[nomEquipe] = {
                score: 0,
                aRepondu: false,
                socketId: socket.id,
                connectee: true
            };

            // Une équipe qui rejoint en cours de QCM ne peut pas
            // répondre à une question déjà lancée.
            if (
                partieEnCours &&
                mancheActuelle === "qcm" &&
                questionEnCours &&
                !questionPrete
            ) {
                equipes[nomEquipe].aRepondu = true;
            }

        } 
        else {

            equipes[nomEquipe].socketId = socket.id;
            equipes[nomEquipe].connectee = true;

            // Ne pas modifier aRepondu lors d’une reconnexion.
        }

        socket.emit("inscription-validee", {
            nom: nomEquipe,
            score: equipes[nomEquipe].score,
            partieEnCours: partieEnCours,
            manche: mancheActuelle,
            reconnexion: equipeExistait,
            peutRepondre: !(partieEnCours && mancheActuelle === "qcm") ||
                (questionEnCours && !equipes[nomEquipe].aRepondu)
        });

        if (partieEnCours) {
            envoyerEtatEquipe(socket);
            if (!equipeExistait && mancheActuelle === "combo" && morceauComboDemarre && !comboTermine) {
                envoyerReponsesCombo();
            }
        }

        io.emit(
            "liste-equipes",
            creerListeEquipes()
        );

        console.log(
            nomEquipe +
            " est inscrit(e)"
        );
    });

    socket.on("supprimer-equipe", (nomEquipe) => {
        if (!exigerAnimateur(socket, "supprimer-equipe")) {
            return;
        }
        if (typeof nomEquipe !== "string") {
            return;
        }
        const equipe = equipes[nomEquipe];
        if (!equipe) {
            return;
        }
        if (equipe.connectee) {
            console.log(
                "Suppression refusée : " + nomEquipe + " est connectée."
            );
            return;
        }
        if (partieEnCours) {
            console.log(
                "Suppression refusée : une partie est en cours."
            );
            return;
        }
        delete equipes[nomEquipe];
        io.emit("liste-equipes", creerListeEquipes());
        console.log(nomEquipe + " a été supprimée.");
    });

    socket.on("demarrer-partie", () => {
        if (!exigerAnimateur(socket, "demarrer-partie")) {
            return;
        }
        reinitialiserCombo(false);
        mancheActuelle = "qcm";
        console.log("La partie est lancée par l'animateur");
        equipeBuzzee = null;

        clearInterval(chrono);

        indiceQuestion = 0;
        partieEnCours = true;

        for (const nomEquipe in equipes) {
            equipes[nomEquipe].score = 0;
            equipes[nomEquipe].aRepondu = false;
        }

        io.emit("partie-demarree");
        io.emit("manche-changee", mancheActuelle);
        io.emit("scores", equipes);

        envoyerQuestion();
    });

    socket.on("affichage-classement", (afficher) => {
        if (!exigerAnimateur(socket, "affichage-classement")) {
            return;
        }
        io.emit("affichage-classement", afficher);
    });

    socket.on("test-sprint", () => {
        if (!exigerAnimateur(socket, "test-sprint")) {
            return;
        }
        console.log("MODE TEST : démarrage direct du Sprint");

        clearInterval(chrono);
        clearInterval(chronoCombo);
        chronoCombo = null;
        reponsesOuvertesCombo = false;

        partieEnCours = true;
        mancheActuelle = "sprint";
        morceauSprint = 1;
        equipeBuzzee = null;
        equipesElimineesSprint = [];

        io.emit("partie-demarree");
        io.emit("manche-changee", mancheActuelle);
        io.emit("scores", equipes);

        io.emit("nouveau-morceau-sprint", {
            numero: morceauSprint,
            total: nombreMorceauxSprint
        });
        envoyerMorceauSprintAnimateur();
    });

    socket.on("test-combo", () => {
        if (!exigerAnimateur(socket, "test-combo")) {
            return;
        }
        console.log("🧪 Test direct du Combo");

        clearInterval(chrono);
        reinitialiserCombo(true);

        partieEnCours = true;
        mancheActuelle = "combo";
        morceauCombo = 1;

        io.emit("partie-demarree");
        io.emit("manche-changee", mancheActuelle);
        io.emit("scores", equipes);

        preparerMorceauCombo();
    });

    socket.on("reponse-equipe", (reponse) => {
        const nomEquipe = socket.nomEquipe;
        if (!partieEnCours || mancheActuelle !== "qcm" ||!questionEnCours || questionPrete) {
            return;
        }
        if (!estEquipeAutorisee(socket, nomEquipe)) {
            return;
        }
        if (equipes[nomEquipe].aRepondu) {
            return;
        }
        equipes[nomEquipe].aRepondu = true;
        const questionActuelle = questions[indiceQuestion];
        const bonneReponse = reponse === questionActuelle.bonneReponse;

        if (bonneReponse) {
            equipes[nomEquipe].score++;
            if (premiereBonneReponse === null) {
                premiereBonneReponse = nomEquipe;
                equipes[nomEquipe].score++;

                console.log(
                    nomEquipe +
                    " gagne le point de rapidité !"
                );
            }
        }
        socket.emit("resultat-reponse", {
            bonne: bonneReponse
        });

        io.emit("scores", equipes);
        console.log(nomEquipe + " a répondu " + (reponse + 1) + " : " + (bonneReponse ? "CORRECT" : "INCORRECT"));

        if (toutesLesEquipesOntRepondu()) {
            clearInterval(chrono);
            questionSuivante();
        }
    });

    socket.on("question-suivante-qcm", () => {
        if (!exigerAnimateur(socket, "question-suivante-qcm")) {
            return;
        }
        if (!partieEnCours || mancheActuelle !== "qcm") {
            return;
        }

        if (!questionEnCours && indiceQuestion < questions.length) {
            envoyerQuestion();
        }
    });

    socket.on("demarrer-question-qcm", () => {
        if (!exigerAnimateur(socket, "demarrer-question-qcm")) {
            return;
        }
        console.log("Demande de démarrage QCM reçue");

        if (!partieEnCours || mancheActuelle !== "qcm") {
            return;
        }

        demarrerChronoQcm();
    });

    socket.on("modifier-score", (donnees) => {
        if (!exigerAnimateur(socket, "modifier-score")) {
            return;
        }
        if (!donnees || typeof donnees !== "object") {
            return;
        }
        const nomEquipe = donnees.nomEquipe;
        const modification = donnees.modification;

        if (!equipes[nomEquipe]) {
            return;
        }
        if (modification !== 1 && modification !== -1) {
            return;
        }
        equipes[nomEquipe].score += modification;

        console.log(
            "Score manuel :",
            nomEquipe,
            modification > 0 ? "+1" : "-1",
            "→",
            equipes[nomEquipe].score
        );
        io.emit("scores", equipes);
    });

    socket.on("buzzer", () => {
        if (!partieEnCours || mancheActuelle !== "sprint") {
            return;
        }
        if (equipeBuzzee !== null) {
            return;
        }
        if (!estEquipeAutorisee(socket, socket.nomEquipe)) {
            return;
        }
        if (equipesElimineesSprint.includes(socket.nomEquipe)) {
            return;
        }

        equipeBuzzee = socket.nomEquipe;
        console.log("BUZZ !", equipeBuzzee);
        io.emit("buzzer-gagnant", equipeBuzzee);
    });

    socket.on("validation-sprint", (bonneReponse) => {
        if (!exigerAnimateur(socket, "validation-sprint")) {
            return;
        }
        if (!partieEnCours || mancheActuelle !== "sprint") {
            return;
        }
        if (equipeBuzzee === null) {
            return;
        }
        const nomEquipe = equipeBuzzee;
        if (bonneReponse === true) {
            equipes[nomEquipe].score++;
            console.log(
                nomEquipe + " gagne 1 point au Sprint"
            );
            io.emit("scores", equipes);
            morceauSuivantSprint();
        } 
        else {
            equipesElimineesSprint.push(nomEquipe);
            console.log(nomEquipe + " est éliminée pour ce morceau");
            equipeBuzzee = null;

            const equipesConnectees = Object.keys(equipes).filter(
            (nom) => equipes[nom].connectee);

            const toutesEliminees = equipesConnectees.every(
                (nom) => equipesElimineesSprint.includes(nom)
            );

            if (toutesEliminees) {
                console.log(
                    "Toutes les équipes sont éliminées : aucun point."
                );

                morceauSuivantSprint();
            } 
            else {
                io.emit(
                    "buzzer-rearme",
                    equipesElimineesSprint
                );
            }          
        }
    });

    socket.on("sprint-personne-ne-trouve", () => {
        if (!exigerAnimateur(socket, "sprint-personne-ne-trouve")) {
            return;
        }
        if (!partieEnCours || mancheActuelle !== "sprint") {
            return;
        }
        if (equipeBuzzee !== null) {
            return;
        }
        console.log(
            "Personne ne trouve : passage au morceau suivant"
        );
        morceauSuivantSprint();
    });

    socket.on("demarrer-morceau-combo", () => {
        if (!exigerAnimateur(socket, "demarrer-morceau-combo")) {
            return;
        }
        demarrerChronoCombo();
    });

    socket.on("combo-morceau-suivant", () => {
        if (!exigerAnimateur(socket, "combo-morceau-suivant")) {
            return;
        }
        // Vérifier que le Combo est actif
        if (!partieEnCours || mancheActuelle !== "combo") {
            return;
        }

        // Empêcher de passer un morceau non commencé ou une manche finie
        if (!morceauComboDemarre || comboTermine) {
            return;
        }

        // Empêcher de passer pendant les 45 secondes
        if (reponsesOuvertesCombo) {
            return;
        }

        // Vérifier que toutes les équipes ont été corrigées
        if (!toutesEquipesCorrigeesCombo()) {
            console.log(
                "Combo : impossible de passer au morceau suivant, corrections incomplètes."
            );
            return;
        }

        // Gérer la fin du dixième morceau
        if (morceauCombo >= nombreMorceauxCombo) {
            console.log("Combo : les 10 morceaux sont terminés.");
            comboTermine = true;
            envoyerReponsesCombo();
            terminerManche();
            return;
        }

        // Préparer le morceau suivant
        morceauCombo++;

        preparerMorceauCombo();
    });

    socket.on("combo-reponse", (reponse) => {
        // Vérifier que le Combo est actif
        if (!partieEnCours || mancheActuelle !== "combo") {
            return;
        }

        // Vérifier que les réponses sont ouvertes
        if (!reponsesOuvertesCombo) {
            return;
        }

        // Vérifier l'identité de l'équipe
        const nomEquipe = socket.nomEquipe;
        if (!estEquipeAutorisee(socket, nomEquipe)) {
            return;
        }

        // Vérifier que la réponse est une chaîne
        if (typeof reponse !== "string") {
            return;
        }

        // Nettoyer la réponse
        const texte = reponse.trim().slice(0, 300);

        if (texte.length === 0) {
            return;
        }

        const ancienneReponse = reponsesCombo[nomEquipe]?.[morceauCombo];

        // Un renvoi identique ne doit pas annuler une correction.
        if (ancienneReponse !== texte) {
            if ([0, 1, 2].includes(correctionsCombo[nomEquipe]?.[morceauCombo])) {
                delete correctionsCombo[nomEquipe][morceauCombo];
                equipesComboARevoir.add(nomEquipe);
            }

            enregistrerReponse(nomEquipe, morceauCombo, texte);
            envoyerReponsesCombo();

            console.log("Combo : réponse enregistrée", nomEquipe, "morceau", morceauCombo);
        }

        // Confirmer la réception
        socket.emit("combo-reponse-enregistree", {
            numero: morceauCombo
        });
    });

    socket.on("combo-corriger", (donnees) => {
        if (!exigerAnimateur(socket, "combo-corriger")) {
            return;
        }
        if (!partieEnCours || mancheActuelle !== "combo" || !morceauComboDemarre || comboTermine) {
            return;
        }
        if (!donnees || typeof donnees !== "object") {
            return;
        }

        const { nomEquipe, numero, points, reponse } = donnees;

        if (typeof nomEquipe !== "string" || !Object.hasOwn(equipes, nomEquipe) ||
            numero !== morceauCombo || ![0, 1, 2].includes(points)) {
            return;
        }

        // La note doit porter sur le texte effectivement lu par l'animateur.
        const texteActuel = reponsesCombo[nomEquipe]?.[numero] ?? "";
        if (reponse !== texteActuel || (!texteActuel && (reponsesOuvertesCombo || points !== 0))) {
            envoyerReponsesCombo(socket);
            return;
        }

        enregistrerCorrection(nomEquipe, numero, points);
        equipesComboARevoir.delete(nomEquipe);

        // Tant que les réponses sont modifiables, les notes restent privées
        // et provisoires. Après le chrono, on applique uniquement la variation.
        if (!reponsesOuvertesCombo) {
            appliquerScoreCombo(nomEquipe);
            io.emit("scores", equipes);
        }

        envoyerReponsesCombo(socket);
    });

    socket.on("disconnect", () => {
        if (socket === socketAnimateur) {
            socketAnimateur = null;
            console.log("L'animateur s'est déconnecté.");
        }

        if (socket.nomEquipe) {
            const nomEquipe = socket.nomEquipe;
            detacherEquipe(socket);
            console.log(nomEquipe + " s'est déconnecté");
        } else {
            console.log("Un appareil vient de se déconnecter");
        }
    });
});

function envoyerQuestion() {
    if (indiceQuestion >= questions.length) {
        terminerManche();
        return;
    }
    questionEnCours = true;
    questionPrete = true;
    premiereBonneReponse = null;

    for (const nomEquipe in equipes) {
        equipes[nomEquipe].aRepondu = false;
    }

    

    tempsRestant = 30;

    const question = questions[indiceQuestion];

    const preparation = {
        manche: mancheActuelle,
        numero: indiceQuestion + 1,
        total: questions.length,
        texte: question.texte,
        reponses: [],
        enAttente: true
    };
    io.emit("nouvelle-question", preparation);
    if (socketAnimateur) {
        socketAnimateur.emit("nouvelle-question", {
            ...preparation,
            reponses: question.reponses
        });
    }

    io.emit("chrono", tempsRestant);
    clearInterval(chrono);

    console.log(
        "Question " +
        (indiceQuestion + 1) +
        " envoyée"
    );
}

function demarrerChronoQcm() {
    if (!questionPrete || !questionEnCours) {
        return;
    }

    questionPrete = false;
    const question = questions[indiceQuestion];
    const lancement = {
        manche: mancheActuelle,
        numero: indiceQuestion + 1,
        total: questions.length,
        texte: question.texte,
        reponses: question.reponses,
        enAttente: false
    };
    const destinataires = socketAnimateur ? io.except(socketAnimateur.id) : io;
    destinataires.emit("nouvelle-question", lancement);
    io.emit("qcm-question-demarree");

    clearInterval(chrono);

    chrono = setInterval(() => {
        tempsRestant--;
        io.emit("chrono", tempsRestant);

        if (tempsRestant <= 0) {
            clearInterval(chrono);

            for (const nomEquipe in equipes) {
                equipes[nomEquipe].aRepondu = true;
            }

            io.emit("temps-ecoule");
            questionSuivante();
        }
    }, 1000);
}

function appliquerScoreCombo(nomEquipe) {
    const nouveauTotal = calculerScoreFinalCombo(nomEquipe);
    const difference = nouveauTotal - (pointsComboAppliques[nomEquipe] ?? 0);
    equipes[nomEquipe].score += difference;
    pointsComboAppliques[nomEquipe] = nouveauTotal;
    console.log(`Combo : ${nomEquipe} | Variation : ${difference} | Total Combo : ${nouveauTotal} | Score général : ${equipes[nomEquipe].score}`);
}

function reinitialiserCombo(retirerPoints) {
    clearInterval(chronoCombo);
    chronoCombo = null;
    morceauCombo = 0;
    tempsRestantCombo = 45;
    reponsesOuvertesCombo = false;
    morceauComboDemarre = false;
    comboTermine = false;
    equipesComboARevoir.clear();

    if (retirerPoints) {
        for (const nomEquipe of Object.keys(equipes)) {
            equipes[nomEquipe].score -= pointsComboAppliques[nomEquipe] ?? 0;
        }
    }
    for (const registre of [reponsesCombo, correctionsCombo, pointsComboAppliques]) {
        for (const nomEquipe of Object.keys(registre)) {
            delete registre[nomEquipe];
        }
    }
}

function envoyerReponsesCombo(destinataire = socketAnimateur) {
    if (mancheActuelle !== "combo" || !morceauComboDemarre ||
        !destinataire || destinataire !== socketAnimateur || destinataire.role !== ROLE_ANIMATEUR) {
        return;
    }

    const reponses = Object.keys(equipes).map(nomEquipe => ({
        nomEquipe,
        reponse: reponsesCombo[nomEquipe]?.[morceauCombo] ?? "",
        points: correctionsCombo[nomEquipe]?.[morceauCombo] ?? null,
        aRevoir: equipesComboARevoir.has(nomEquipe)
    }));
    const corrigees = reponses.filter(equipe => equipe.points !== null).length;

    // Un instantané privé, également utilisé lors d'une reconnexion.
    destinataire.emit("combo-reponses-correction", {
        numero: morceauCombo,
        reponses,
        reponsesOuvertes: reponsesOuvertesCombo,
        terminee: comboTermine,
        corrigees,
        total: reponses.length,
        toutesCorrigees: toutesEquipesCorrigeesCombo()
    });
}

function preparerMorceauCombo() {
    if (!partieEnCours || mancheActuelle !== "combo") {
        return;
    }

    if (morceauCombo < 1 || morceauCombo > nombreMorceauxCombo) {
        return;
    }

    // Aucun chronomètre ne doit rester actif
    clearInterval(chronoCombo);
    chronoCombo = null;

    tempsRestantCombo = 45;
    reponsesOuvertesCombo = false;
    morceauComboDemarre = false;
    equipesComboARevoir.clear();

    console.log(
        "Combo : préparation du morceau",
        morceauCombo,
        "/",
        nombreMorceauxCombo
    );

    // Informer les interfaces qu'un morceau est prêt
    io.emit("combo-morceau-prepare", {
        numero: morceauCombo,
        total: nombreMorceauxCombo,
        temps: tempsRestantCombo
    });
}

function toutesEquipesCorrigeesCombo() {
    const nomsEquipes = Object.keys(equipes);

    // Il faut au moins une équipe
    if (nomsEquipes.length === 0) {
        return false;
    }

    // Vérifier que chaque équipe possède une correction
    return nomsEquipes.every((nomEquipe) => {

        const correction =
            correctionsCombo[nomEquipe]?.[morceauCombo];

        return [0, 1, 2].includes(correction);
    });
}

function demarrerChronoCombo() {
    if (!partieEnCours || mancheActuelle !== "combo") {
        return;
    }

    if (morceauComboDemarre || reponsesOuvertesCombo || comboTermine) {
        return;
    }

    if (morceauCombo < 1 || morceauCombo > nombreMorceauxCombo) {
        return;
    }

    morceauComboDemarre = true;
    reponsesOuvertesCombo = true;
    tempsRestantCombo = 45;

    console.log("Combo : lancement du morceau", morceauCombo);

    io.emit("combo-demarre", {
        numero: morceauCombo,
        temps: tempsRestantCombo
    });
    envoyerReponsesCombo();

    clearInterval(chronoCombo);

    chronoCombo = setInterval(() => {
        tempsRestantCombo--;
        io.emit("combo-chrono", tempsRestantCombo);

        if (tempsRestantCombo <= 0) {
            clearInterval(chronoCombo);
            chronoCombo = null;
            reponsesOuvertesCombo = false;
            console.log(
                "Combo : fin du temps pour le morceau",
                morceauCombo
            );
            io.emit("combo-temps-ecoule", {
                numero: morceauCombo
            });
            // Publier les notes déjà établies après verrouillage des réponses.
            for (const nomEquipe of Object.keys(equipes)) {
                if ([0, 1, 2].includes(correctionsCombo[nomEquipe]?.[morceauCombo])) {
                    appliquerScoreCombo(nomEquipe);
                }
            }
            io.emit("scores", equipes);
            envoyerReponsesCombo();
        }  
    }, 1000);
}

function toutesLesEquipesOntRepondu() {
    const noms = Object.keys(equipes);
    if (noms.length === 0) {
        return false;
    }
    for (let i = 0; i < noms.length; i++) {
        if (!equipes[noms[i]].aRepondu) {
            return false;
        }
    }
    return true;
}

function questionSuivante() {
    if (!questionEnCours) {
        return;
    }

    questionEnCours = false;
    indiceQuestion++;

    if (indiceQuestion >= questions.length) {
        terminerManche();
        return;
    }

    console.log(
        "Question terminée. En attente de l'animateur."
    );

    io.emit("qcm-attente-question-suivante");
}

function terminerPartie() {
    clearInterval(chrono);
    clearInterval(chronoCombo);
    chronoCombo = null;
    reponsesOuvertesCombo = false;
    partieEnCours = false;
    io.emit("partie-terminee");
    io.emit("scores", equipes);
    console.log("La partie est terminée");
}

function terminerManche() {
    clearInterval(chrono);
    io.emit("manche-terminee", mancheActuelle);
    console.log(
        "Manche terminée :",
        mancheActuelle
    );
}

function creerListeEquipes() {
    const liste = [];
    for (const nomEquipe in equipes) {
        liste.push({
            nom: nomEquipe,
            score: equipes[nomEquipe].score,
            connectee: equipes[nomEquipe].connectee
        });
    }
    return liste;
}

serveur.listen(3000, () => {
    console.log("Musikal Kombat est lancé !");
    console.log("http://localhost:3000");
    console.log("🔐 Code animateur : " + CODE_ANIMATEUR +
        " (à transmettre au présentateur)");
});
