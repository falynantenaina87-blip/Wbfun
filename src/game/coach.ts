import { Coord, GameState, MoveAction, WALL_GRID_SIZE, WallPlacement } from './types';
import {
  applyMove,
  buildWallGrids,
  formatCoordLabel,
  getGoalRow,
  getShortestPath,
  getValidPawnMoves,
  shortestDistanceGrid,
  validateWallPlacementFromGrids,
} from './rules';
import { computeAIMove } from './ai';

export type CoachSituationTag =
  | 'opening'
  | 'race_even'
  | 'player_ahead'
  | 'player_behind'
  | 'jump_opportunity'
  | 'diagonal_jump'
  | 'edge_corridor'
  | 'wall_battle'
  | 'urgent_defense'
  | 'final_sprint'
  | 'low_walls'
  | 'wall_advantage'
  | 'repetition_warning'
  | 'draw_repetition'
  | 'victory'
  | 'defeat';

export interface CoachVisualAnnotations {
  solutionMove: MoveAction | null;
  alternativeIdea: MoveAction | null;
  alternativeText: string;
  threatCells: Coord[];
  threatText: string;
  dangerWallHint: WallPlacement | null;
  problemWallText: string;
}

export interface CoachAdvice {
  situationTag: CoachSituationTag;
  situationLabel: string;
  headline: string;
  commentary: string;
  recommendationText: string;
  extraTip: string;
  suggestedMove: MoveAction | null;
  visuals: CoachVisualAnnotations;
}

// --- Large Library of Pre-Recorded French Dialogues (100% offline) ---

const OPENING_DIALOGUES = [
  "Bienvenue sur le plateau ! Au début, votre priorité est de progresser vers le centre sans gaspiller vos murs trop tôt.",
  "Premier principe d'or : un mur posé trop tôt sans allonger réellement le chemin adverse est souvent un mur perdu pour la fin de partie.",
  "Avancez droit vers le cœur du plateau (colonnes D, E, F) : cela vous laisse deux couloirs libres si j'essaie de vous bloquer.",
  "Gardez vos 10 murs en réserve au démarrage. Observer d'abord l'axe choisi par l'adversaire permet des blocages bien plus rentables.",
  "Sur les 3 premiers coups, la vitesse pure prime. Chaque case gagnée vers la ligne 9 met la pression sur votre adversaire.",
  "Observez la symétrie de départ : nous sommes tous les deux à 8 cases du but. Celui qui prend le centre dicte le tempo.",
  "Évitez de longer les colonnes A ou I dès l'ouverture : sur les bords, un seul mur suffit parfois à vous enfermer dans un couloir étroit.",
  "Pensez toujours deux coups à l'avance : si vous avancez maintenant, où poserez-vous votre premier barrage quand nos pions se rapprocheront ?",
  "Un joueur patient attend souvent le 4e ou 5e coup avant de poser son premier mur, quand la route adverse est bien lisible.",
  "Au centre du plateau, vous disposez toujours de trois directions vers l'avant ou les côtés, ce qui rend vos déplacements difficiles à prévoir.",
];

const RACE_EVEN_DIALOGUES = [
  "Nous sommes à parfaite égalité de distance ! Dans cette situation, celui qui a le trait garde un léger avantage de tempo.",
  "Course au coude-à-coude : avancez si votre chemin est fluide, ou cherchez un mur qui me force à dévier d'au moins 2 cases.",
  "Égalité parfaite sur les chemins les plus courts. Posez-vous la question : un mur maintenant me fait-il gagner plus de temps qu'un pas en avant ?",
  "Attention aux échanges de murs symétriques : si vous me bloquez d'une seule case, je peux répondre et reprendre le dessus.",
  "Position très équilibrée. Un bon joueur vérifie toujours s'il peut ouvrir deux routes parallèles avant de s'engager dans un couloir.",
  "Nous sommes à distance égale. Gardez un œil sur vos réserves de murs : en fin de partie, le dernier mur décide souvent du vainqueur.",
  "À égalité, un mur qui me rallonge de +2 cases vous donne immédiatement l'initiative de la course.",
  "Ne posez un mur à égalité que si le gain net est positif : vérifiez qu'il ne ferme pas non plus votre propre raccourci.",
  "Si nos pions approchent du milieu, anticipez le face-à-face : celui qui entre en position de saut peut prendre une case d'avance.",
  "Dans une course équilibrée, la qualité de vos derniers murs compte plus que la précipitation.",
];

const PLAYER_AHEAD_DIALOGUES = [
  "Vous avez l'avantage sur la course ! Inutile de sur-défendre : continuez d'avancer tant que votre couloir reste court.",
  "Votre chemin est plus court que le mien. Quand on mène la course, chaque pas en avant rapproche de la victoire.",
  "Belle avance ! Forcez-moi à dépenser mes murs pour vous ralentir pendant que vous économisez les vôtres.",
  "Vous êtes devant ! Évitez les murs inutiles : gardez-en au moins 2 ou 3 pour bloquer ma dernière percée si je reviens.",
  "Vous contrôlez le rythme de la partie. Restez près de plusieurs sorties pour éviter qu'un seul mur ne vous impose un grand détour.",
  "Position favorable : avancez avec confiance, mais surveillez les rainures devant vous au cas où je tenterais un barrage transversal.",
  "Quand vous menez de 2 cases ou plus, la règle est simple : courez vers l'arrivée et ne réagissez que si mon chemin devient plus court.",
  "Votre avance est précieuse. Gardez un chemin secondaire ouvert sur le côté pour amortir mon prochain mur.",
  "Ne me donnez pas de saut gratuit en vous collant inutilement face à mon pion si votre avance est déjà nette.",
  "Très bonne dynamique : laissez-moi prendre les risques pendant que vous sécurisez la ligne 9.",
];

const PLAYER_BEHIND_DIALOGUES = [
  "Je suis en avance sur la course. C'est le moment idéal pour chercher un mur qui casse mon chemin le plus court !",
  "Vous avez du retard en distance : un simple pas en avant ne suffira peut-être pas, regardez si un mur peut m'ajouter +2 ou +3 cases.",
  "Ne paniquez pas face au retard : avec des murs bien placés, vous pouvez retourner l'écart en un seul coup.",
  "Cherchez un mur qui s'appuie sur un mur déjà posé ou sur le bord du plateau : les murs connectés créent les plus grands détours.",
  "Mon trajet est plus court pour l'instant. Utilisez le bouton « Chemin » en pointillés pour visualiser où un mur me pénalise le plus !",
  "Retard tactique : évitez de poser un mur qui ne m'ajoute qu'une case. Visez au minimum +2 cases d'écart en votre faveur.",
  "Pour combler le retard, obligez-moi à faire demi-tour dans un couloir déjà partiellement fermé.",
  "Inspectez les deux colonnes qui entourent mon pion : un mur vertical bien placé peut couper ma sortie latérale avant un blocage horizontal.",
  "Attention : si vous avez beaucoup de retard, économisez deux murs pour bâtir un vrai barrage en « L » plutôt qu'un mur isolé.",
  "Votre objectif immédiat est de casser ma ligne droite vers la ligne 1 sans allonger votre propre route.",
];

const JUMP_DIALOGUES = [
  "Nos pions sont face à face ! Profitez de la règle du saut : vous pouvez bondir par-dessus mon pion et gagner deux cases d'un coup.",
  "Opportunité de saut ! Sauter par-dessus l'adversaire est souvent le coup le plus rapide pour traverser le milieu de plateau.",
  "Regardez la case surlignée derrière ou à côté de moi : le face-à-face vous offre un bond tactique précieux.",
  "Attention en face-à-face : vérifiez si la case derrière moi est libre (saut direct) ou murée (saut en diagonale).",
  "Le saut par-dessus le pion adverse permet parfois d'esquiver un mur préparé juste derrière vous !",
  "En sautant maintenant, vous inversez la position des pions et gagnez un précieux temps d'avance.",
  "Si la case derrière moi est bloquée par un mur, le saut en diagonale vous permet de contourner directement le barrage !",
  "Profitez de cette confrontation directe : le saut réduit votre chemin plus vite qu'un déplacement ordinaire.",
];

const URGENT_DEFENSE_DIALOGUES = [
  "Alerte critique ! Je ne suis plus qu'à 1 ou 2 cases de votre ligne de départ. Vous devez me barrer la route immédiatement si possible !",
  "Danger immédiat sur votre ligne d'arrivée ! Vérifiez d'urgence un mur horizontal ou vertical pour allonger mon dernier sprint.",
  "Situation d'urgence : sans blocage immédiat (ou si vous gagnez avant moi), la partie peut se jouer au prochain coup.",
  "Attention, la ligne 1 est toute proche pour mon pion ! Inspectez les rainures juste devant moi pour couper mon accès direct.",
  "Dernier rempart ! Même si un mur ne me rajoute qu'une ou deux cases ici, il peut vous offrir le tour décisif pour passer devant.",
  "Défense absolue requise : vérifiez bien qu'un mur ne me laisse pas un saut en diagonale gratuit vers la victoire.",
  "Si vous n'avez pas de mur bloquant devant moi, regardez s'il existe un barrage latéral qui me force à remonter.",
  "C'est le moment critique : un seul mur placé devant la ligne 1 peut encore retourner toute la partie.",
  "Vérifiez les deux côtés du couloir menant à la ligne 1 : fermer un seul côté ne suffit pas si je peux contourner en 2 pas.",
  "Attention aux doubles menaces sur la ligne 1 : bloquez d'abord le chemin le plus court indiqué en rouge.",
];

const FINAL_SPRINT_DIALOGUES = [
  "La ligne 9 est à portée de main ! Foncez droit au but, chaque case compte.",
  "Sprint final ! Si le passage vers la ligne 9 est ouvert, ne perdez pas de temps avec des murs superflus.",
  "Dernière ligne droite : vérifiez les cases d'arrivée disponibles — parfois plusieurs colonnes mènent au même nombre de coups.",
  "Vous touchez au but ! Assurez votre trajectoire la plus courte vers la ligne d'arrivée.",
  "Plus qu'un ou deux pas vers la victoire ! Restez attentif à un éventuel dernier mur défensif de ma part.",
  "Si j'essaie de bloquer votre dernière case, gardez un œil sur un contournement par la colonne voisine.",
  "Bravo pour l'approche finale : avancez sans hésiter tant que votre chemin reste dégagé.",
  "Victoire imminente : un pas de plus vers la ligne 9 met une pression maximale.",
];

const LOW_WALLS_DIALOGUES = [
  "Il ne vous reste presque plus de murs ! Utilisez-les uniquement pour un blocage décisif (+2 cases minimum ou défense vitale).",
  "Réserve critique de murs : sans mur, vous ne pourrez plus dévier mon pion. Chaque pose doit maintenant être chirurgicale.",
  "Économisez vos tout derniers murs ! Parfois la simple menace d'avoir encore un mur oblige l'adversaire à rester prudent.",
  "Vos derniers murs sont précieux : ne les dépensez pas si vous êtes déjà en train de gagner la course à pied.",
  "Attention au stock bas : anticipez votre route jusqu'à la ligne 9 en supposant que je vais utiliser mes murs restants.",
  "Avec peu de murs restants, cherchez à vous appuyer sur les murs déjà présents sur le plateau pour maximiser l'impact.",
  "Si vous tombez à 0 mur, votre seule arme devient la vitesse et le saut : avancez au plus court.",
  "Ne gaspillez surtout pas votre dernier mur sur un détour d'une seule case.",
];

const WALL_ADVANTAGE_DIALOGUES = [
  "Vous disposez d'une nette supériorité en murs ! Vous pouvez m'imposer plusieurs détours successifs pour prendre l'avantage.",
  "Avec plus de murs en réserve, le temps joue pour vous : construisez un labyrinthe progressif en reliant vos murs aux miens.",
  "Bel avantage matériel : n'hésitez pas à combiner un mur horizontal et un mur vertical pour allonger nettement mon parcours.",
  "Supériorité en murs : vous avez le luxe de bloquer mes couloirs rapides tout en gardant de quoi défendre votre ligne.",
  "Profitez de votre stock de murs supérieur pour fermer le côté où je me dirige et me renvoyer vers le bord opposé.",
  "Votre réserve de murs est votre meilleur atout : utilisez-la pour allonger ma route avant la dernière ligne droite.",
  "Quand vous avez 3 murs d'avance, chaque mur bien posé creuse un écart difficile à rattraper.",
  "Combinez vos murs avec les bords du plateau pour me contraindre à de longs contournements.",
];

const PLAYER_GOOD_PAWN_PRAISE = [
  "Bon déplacement : vous réduisez votre distance vers la ligne 9.",
  "Coup logique et efficace : vous gardez le cap vers votre objectif.",
  "Belle avancée ! Vous conservez vos murs pour un moment plus décisif.",
  "Mouvement solide, votre trajet se raccourcit proprement.",
  "Bien joué, avancer ici met une pression constante sur ma défense.",
  "Progression propre et directe : vous ne perdez aucun temps.",
  "Excellent tempo : vous avancez tout en préservant vos options.",
  "C'est juste : avancer ici reste supérieur à un mur prématuré.",
];

const DIAGONAL_JUMP_DIALOGUES = [
  "Saut en diagonale débloqué ! Un mur ou le bord bloque le saut direct derrière mon pion, vous pouvez bifurquer sur le côté.",
  "Position rare et décisive : le saut diagonal vous permet de contourner directement mon barrage tout en progressant !",
  "Observez la case en diagonale : contourner mon pion par le flanc évite le cul-de-sac derrière moi.",
  "Le face-à-face devant un mur offre un double choix latéral : choisissez la colonne où le trajet vers la ligne 9 est le plus court.",
  "Astuce tactique : un saut en diagonale change instantanément votre colonne d'attaque sans perdre un tour de mur.",
  "Vérifiez bien les deux diagonales possibles : l'une d'elles vous rapproche souvent beaucoup plus vite d'une sortie libre.",
  "Profitez de cet appui sur mon pion : sauter en biais contourne parfois un mur entier d'un seul geste !",
  "Saut diagonal actif ! C'est l'une des armes les plus rapides pour briser une défense serrée.",
];

const EDGE_CORRIDOR_DIALOGUES = [
  "Attention au bord du plateau ! Sur les colonnes A ou I, un seul mur transversal ou latéral peut vite vous enfermer.",
  "Vous longez la bordure : pensez à revenir vers le centre dès que possible pour retrouver plusieurs couloirs de fuite.",
  "Prudence près du bord ! Les couloirs latéraux sont faciles à refermer avec un barrage en « L ».",
  "Sur le bord, vous n'avez qu'une seule direction latérale pour esquiver : anticipez mon prochain mur avant de vous engager trop loin.",
  "Si vous restez sur la colonne extérieure, gardez un œil sur l'espace derrière vous pour éviter un demi-tour forcé.",
  "Un décalage d'une case vers l'intérieur double immédiatement vos options de passage.",
  "Les bords sont pratiques pour esquiver un mur central, mais ne vous y laissez pas piéger en fin de course.",
  "Vérifiez la zone orange/rouge : un mur posé juste devant vous sur le bord peut vous renvoyer vers le milieu.",
];

const WALL_BATTLE_DIALOGUES = [
  "Bataille de murs intense ! Avec autant de barrages sur le plateau, chaque ouverture étroite devient stratégique.",
  "Le labyrinthe s'épaissit : avant chaque déplacement, vérifiez que vous ne vous engagez pas dans un couloir que je peux fermer.",
  "Plusieurs murs sont déjà en place : exploitez les appuis existants pour économiser vos propres murs.",
  "Dans un plateau chargé, un seul mur connecté à deux autres peut provoquer un détour de +4 cases ou plus !",
  "Regardez la géométrie globale des barrages : le côté le plus dégagé offre souvent le sprint final le plus sûr.",
  "Quand le milieu est encombré, un saut ou un mur vertical de liaison peut débloquer toute la situation.",
  "Attention aux impasses cachées : utilisez le tracé « Chemin » pour repérer la véritable sortie la plus courte.",
  "En phase de labyrinthe, comptez les coups restants avant d'investir un mur : la précision prime sur la vitesse.",
];

const PLAYER_SIDE_PAWN_COMMENT = [
  "Vous contournez l'obstacle prudemment pour retrouver un passage ouvert.",
  "Pas latéral intelligent pour éviter un cul-de-sac et garder deux options.",
  "Contournement nécessaire : c'est parfois le prix pour passer autour d'un barrage.",
  "Vous ajustez votre axe pour viser un meilleur couloir vers la ligne 9.",
  "Manœuvre de dégagement utile pour préparer votre remontée.",
  "Ce décalage ouvre une nouvelle route vers les colonnes centrales.",
  "Bon réflexe : vous quittez un secteur encombré avant qu'il ne soit fermé.",
  "Déplacement latéral propre pour garder de la flexibilité au tour suivant.",
];

const PLAYER_GREAT_WALL_PRAISE = [
  "Superbe mur ! Vous venez d'allonger mon parcours de manière très rentable.",
  "Excellent blocage tactique ! Ce mur me force à faire un vrai détour sans vous gêner.",
  "Très beau coup de mur : le différentiel de distance bascule nettement en votre faveur.",
  "C'est exactement l'usage idéal d'un mur : un impact fort pour un seul mur dépensé.",
  "Magnifique anticipation ! Ce barrage coupe mon axe principal.",
  "Mur redoutable ! Vous exploitez parfaitement la géométrie du plateau.",
  "Quel coup d'œil ! Vous m'obligez à contourner tout le secteur.",
  "Blocage de maître : vous exploitez un mur existant pour multiplier le détour.",
];

const PLAYER_OK_WALL_COMMENT = [
  "Mur correct : vous me ralentissez légèrement, même si l'impact reste modéré.",
  "Blocage honnête : ce mur ferme une porte, surveillez maintenant mon contournement.",
  "Ce mur me fait dévier un peu, restez vigilant sur le couloir opposé.",
  "Pose défensive raisonnable pour freiner ma progression directe.",
  "Barrage utile pour casser mon rythme, pensez déjà à fermer la seconde issue.",
  "Ce mur réduit mes options sur ce flanc sans vous bloquer.",
  "Placement solide : vous préparez un verrouillage sur ce côté du plateau.",
  "Coup prudent qui sécurise temporairement votre secteur.",
];

const PLAYER_WEAK_WALL_FEEDBACK = [
  "Ce mur est légal, mais il allonge peu mon chemin. Essayez de viser des murs qui ajoutent au moins +2 cases à l'adversaire.",
  "Conseil de placement : ce mur ne me ralentit que très peu. Avant de confirmer, activez « Chemin » pour mesurer l'impact exact !",
  "Attention : un mur qui allonge aussi votre propre chemin ou laisse un passage adjacent gratuit est souvent moins fort qu'avancer.",
  "Idée intéressante, mais vérifiez si ce mur crée un vrai détour. En général, on cherche un gain net de +2 cases minimum.",
  "Mur un peu timide : j'avais encore un autre itinéraire aussi court. Pensez à fermer les deux côtés d'un même couloir.",
  "Bien tenté, toutefois ce mur consomme votre stock sans me coûter beaucoup de temps. Gardez l'œil sur le différentiel !",
  "Prudence : ce mur vous pénalise autant ou plus que moi. Vérifiez toujours votre propre tracé avant de confirmer.",
  "Ce barrage laisse un passage immédiat juste à côté : reliez plutôt vos murs à un obstacle existant.",
];

const COACH_MOVE_EXPLANATIONS_PAWN = [
  "De mon côté, j'avance mon pion : aucune pose de mur n'était assez rentable ce tour-ci.",
  "Je réduis ma distance vers votre ligne 1 pour maintenir la pression sur la course.",
  "J'ai choisi de progresser avec mon pion afin de préserver mes murs pour la fin de partie.",
  "Mon pion avance : je garde un couloir court tout en surveillant vos options de blocage.",
  "Je préfère avancer maintenant et attendre que vous vous engagiez avant de poser un nouveau mur.",
  "Je rapproche mon pion de l'arrivée pour vous forcer à défendre ou à accélérer.",
  "Avance directe de mon pion : je profite du couloir ouvert avant qu'il ne soit refermé.",
  "Je progresse d'une case pour rester menaçant sur l'axe central.",
];

const COACH_MOVE_EXPLANATIONS_WALL = [
  "De mon côté, j'ai posé un mur pour casser votre ligne droite et vous forcer à contourner !",
  "J'ai investi un mur ici car votre trajet devenait trop court : observez votre nouveau détour.",
  "J'utilise un mur défensif pour refermer l'axe central et ralentir votre progression.",
  "Ce mur rallonge votre parcours vers la ligne 9 tout en laissant mon propre chemin intact.",
  "J'ai choisi ce mur pour vous obliger à changer de couloir et reprendre l'avantage de distance.",
  "Ce barrage s'appuie sur la structure du plateau pour maximiser votre nombre de pas.",
  "J'ai bloqué votre raccourci pour protéger mon avance dans la course.",
  "Ce mur limite vos sorties latérales et oriente votre pion vers le secteur le plus long.",
];

const VICTORY_COACH_DIALOGUES = [
  "Bravo, partie maîtrisée ! Vous avez su combiner progression efficace et murs décisifs.",
  "Victoire méritée ! Votre gestion du différentiel de distance a fait la différence.",
  "Félicitations ! Vous avez trouvé la faille dans ma défense et atteint la ligne 9 le premier.",
  "Magnifique fin de partie ! Vos blocages ont parfaitement préparé votre sprint final.",
  "Superbe victoire tactique : vous avez conservé vos murs au bon moment.",
  "Excellente lecture du plateau ! Votre dernier sprint était imparable.",
  "Victoire convaincante : vous maîtrisez désormais très bien l'art du blocage.",
];

const DEFEAT_COACH_DIALOGUES = [
  "Belle bataille ! Analysez avec le bouton Annuler à quel moment l'écart de distance s'est creusé.",
  "Cette fois je passe le premier, mais vous avez posé de bonnes bases. Essayez d'économiser vos murs pour les 4 dernières lignes !",
  "Défaite instructive : pensez à utiliser l'aide « Chemin » pour tester l'impact de vos murs avant de les confirmer.",
  "J'ai réussi à passer grâce à un couloir laissé ouvert. En fin de partie, pensez à relier deux murs pour bloquer toute sortie.",
  "Bien joué malgré tout : rejouez la partie pour tester un blocage plus précoce sur mon axe central.",
  "Partie serrée ! La différence s'est jouée sur le timing d'un mur décisif.",
  "Continuez ainsi : essayez d'anticiper les failles oranges/rouges un tour plus tôt lors de la prochaine manche.",
];

const REPETITION_WARNING_DIALOGUES = [
  "Attention à la répétition de coups ! Cette position vient d'apparaître pour la 2e fois : une 3e répétition déclencherait un match nul.",
  "Boucle détectée (2/3) : évitez de faire des allers-retours stériles. Posez un mur ou changez de colonne pour rompre la symétrie !",
  "Alerte triple répétition : si vous revenez encore une fois sur cette configuration exacte sans poser de mur, la partie sera nulle.",
  "Vous oscillez entre deux cases. Un bon stratège brise la répétition en ouvrant un nouvel axe ou en investissant un mur.",
  "Deuxième apparition de cette position : vérifiez la solution violette ou l'idée cyan pour prendre une direction décisive.",
  "Ne tombez pas dans le nul par répétition si vous visez la victoire : forcez un changement de rythme dès ce tour !",
  "Si vous êtes en retard et souhaitez annuler la partie, la 3e répétition offre le nul ; sinon, changez vite de couloir.",
  "Position répétée deux fois : chaque aller-retour vous rapproche d'un match nul automatique au 3e passage.",
];

const DRAW_REPETITION_DIALOGUES = [
  "Match nul par triple répétition ! La même position exacte s'est reproduite 3 fois sans progression ni pose de mur.",
  "Égalité tactique : aucun des deux camps n'a voulu céder le couloir, la partie se conclut donc logiquement par un nul.",
  "Triple répétition atteinte ! Pour décrocher la victoire la prochaine fois, utilisez un mur afin de briser la boucle.",
  "Fin de partie sur un match nul : c'est parfois une bonne ressource défensive lorsque l'adversaire mène à la course.",
];

export const EXTRA_COACH_TIPS: readonly string[] = [
  "Astuce : un mur placé juste derrière votre adversaire ou sur ses flancs l'empêche parfois de sauter efficacement.",
  "Astuce : gardez toujours un œil sur l'autre bord du plateau. Un mur central pousse souvent l'adversaire vers le côté le plus long.",
  "Astuce : en fin de partie, deux murs posés en « L » ou en escalier peuvent créer un détour de +4 à +6 cases décisif.",
  "Astuce : quand il ne vous reste qu'un mur, ne le posez pas trop tôt — la menace seule oblige votre adversaire à rester prudent.",
  "Astuce : avant de valider un mur, vérifiez toujours avec le tracé en pointillés si vous ne vous bloquez pas vous-même une future diagonale.",
  "Astuce : si vous avez 2 cases d'avance, privilégiez la course directe plutôt que de vous lancer dans une guerre de murs.",
  "Astuce : la règle d'or d'un mur offensif est d'ajouter au moins +2 cases à l'adversaire sans allonger votre propre route.",
  "Astuce : un mur horizontal posé juste devant la ligne de départ adverse peut forcer un grand retour en arrière si les côtés sont déjà fermés.",
  "Astuce : méfiez-vous des couloirs d'une seule case de large — ils sont faciles à refermer par l'arrière pour créer un demi-tour complet.",
  "Astuce : quand deux pions se font face avec un mur juste derrière l'adversaire, le saut en diagonale permet de changer de colonne gratuitement.",
  "Astuce : compter les murs restants de chaque joueur est aussi important que compter les cases jusqu'à la ligne d'arrivée.",
  "Astuce : en milieu de partie, les intersections des colonnes C à F concentrent la majorité des blocages stratégiques.",
  "Astuce : si vous bloquez un côté du plateau, ne laissez pas l'adversaire glisser par un espace de 1 case près du bord.",
  "Astuce : lorsque vous êtes mené au score, n'hésitez pas à sacrifier un mur pour vous ouvrir une sortie ou casser un piège.",
  "Astuce : en début de partie, avancer sur la colonne E oblige l'adversaire à dépenser plus d'énergie pour vous dévier.",
  "Astuce : n'oubliez pas que le bouton Annuler vous permet de tester plusieurs réactions face au même mur adverse.",
  "Astuce : un mur vertical bien placé au milieu peut bloquer simultanément deux chemins obliques adverses.",
  "Astuce : observez toujours la zone rouge (menace) avant de bouger : si l'adversaire est à 2 cases du but, la défense passe avant tout.",
  "Astuce : en mode Entraîneur, la rainure orange pointillée indique le mur le plus dangereux que l'adversaire pourrait poser contre vous.",
  "Astuce : la case ou rainure cyan représente une idée alternative pour varier votre stratégie (attaquer avec un mur ou économiser).",
  "Astuce : la couleur violette désigne la solution optimale calculée par l'Entraîneur selon votre position actuelle.",
  "Astuce : si vous voyez un mur adverse dangereux en orange, vous pouvez parfois avancer vers une colonne qui annule cette menace.",
  "Astuce : garder un mur d'avance en fin de partie équivaut souvent à 2 ou 3 cases d'avance sur la course.",
  "Astuce : ne laissez jamais votre adversaire traverser la ligne centrale sans avoir vérifié s'il peut être dévié d'un seul mur.",
];

export function getCoachDialogueCount(): number {
  return (
    OPENING_DIALOGUES.length +
    RACE_EVEN_DIALOGUES.length +
    PLAYER_AHEAD_DIALOGUES.length +
    PLAYER_BEHIND_DIALOGUES.length +
    JUMP_DIALOGUES.length +
    DIAGONAL_JUMP_DIALOGUES.length +
    EDGE_CORRIDOR_DIALOGUES.length +
    WALL_BATTLE_DIALOGUES.length +
    URGENT_DEFENSE_DIALOGUES.length +
    FINAL_SPRINT_DIALOGUES.length +
    LOW_WALLS_DIALOGUES.length +
    WALL_ADVANTAGE_DIALOGUES.length +
    PLAYER_GOOD_PAWN_PRAISE.length +
    PLAYER_SIDE_PAWN_COMMENT.length +
    PLAYER_GREAT_WALL_PRAISE.length +
    PLAYER_OK_WALL_COMMENT.length +
    PLAYER_WEAK_WALL_FEEDBACK.length +
    COACH_MOVE_EXPLANATIONS_PAWN.length +
    COACH_MOVE_EXPLANATIONS_WALL.length +
    VICTORY_COACH_DIALOGUES.length +
    DEFEAT_COACH_DIALOGUES.length +
    REPETITION_WARNING_DIALOGUES.length +
    DRAW_REPETITION_DIALOGUES.length +
    EXTRA_COACH_TIPS.length
  );
}

function pick<T>(arr: readonly T[], seed: number): T {
  const idx = Math.abs(seed) % arr.length;
  return arr[idx];
}

function describeMove(action: MoveAction): string {
  if (action.type === 'pawn') {
    return `déplacer votre pion en ${formatCoordLabel(action.to)}`;
  }
  const dir = action.wall.orientation === 'H' ? 'horizontal' : 'vertical';
  return `poser un mur ${dir} en ${formatCoordLabel({ r: action.wall.r, c: action.wall.c })}`;
}

function findBestAlternativeWall(
  state: GameState,
  d1Base: number,
  d2Base: number,
  excludeWall?: WallPlacement
): { move: MoveAction; netGain: number; oppGain: number } | null {
  if (state.wallsLeft[1] <= 0) return null;

  const { h, v } = buildWallGrids(state.walls);
  let bestWall: WallPlacement | null = null;
  let bestScore = -999;
  let bestNet = 0;
  let bestOppGain = 0;

  for (let r = 0; r < WALL_GRID_SIZE; r++) {
    for (let c = 0; c < WALL_GRID_SIZE; c++) {
      for (const orientation of ['H', 'V'] as const) {
        if (
          excludeWall &&
          excludeWall.r === r &&
          excludeWall.c === c &&
          excludeWall.orientation === orientation
        ) {
          continue;
        }
        const w: WallPlacement = { r, c, orientation };
        const check = validateWallPlacementFromGrids(
          w,
          state.pawns[1],
          state.pawns[2],
          state.wallsLeft[1],
          h,
          v
        );
        if (!check.valid) continue;

        const idx = r * WALL_GRID_SIZE + c;
        if (orientation === 'H') h[idx] = 1;
        else v[idx] = 1;

        const newD1 = shortestDistanceGrid(state.pawns[1].r, state.pawns[1].c, getGoalRow(1), h, v);
        const newD2 = shortestDistanceGrid(state.pawns[2].r, state.pawns[2].c, getGoalRow(2), h, v);

        if (orientation === 'H') h[idx] = 0;
        else v[idx] = 0;

        const oppGain = newD2 - d2Base;
        const selfLoss = newD1 - d1Base;
        const net = oppGain - selfLoss;
        const score = net * 10 + oppGain;
        if (score > bestScore && oppGain >= 1) {
          bestScore = score;
          bestWall = w;
          bestNet = net;
          bestOppGain = oppGain;
        }
      }
    }
  }

  if (!bestWall) return null;
  return {
    move: { type: 'wall', player: 1, wall: bestWall },
    netGain: bestNet,
    oppGain: bestOppGain,
  };
}

function findBestPawnAdvance(state: GameState): { move: MoveAction; newDist: number } | null {
  const moves = getValidPawnMoves(state, 1);
  if (moves.length === 0) return null;
  const { h, v } = buildWallGrids(state.walls);
  let bestTo = moves[0];
  let bestDist = Infinity;
  for (const to of moves) {
    const d = shortestDistanceGrid(to.r, to.c, getGoalRow(1), h, v);
    if (d !== -1 && d < bestDist) {
      bestDist = d;
      bestTo = to;
    }
  }
  return { move: { type: 'pawn', player: 1, to: bestTo }, newDist: bestDist };
}

function evaluateLastMovesComment(state: GameState, seed: number): string {
  const len = state.history.length;
  if (len === 0) return '';

  const lastEntry = state.history[len - 1];
  const prevPlayerEntry =
    len >= 2 && state.history[len - 2].action.player === 1
      ? state.history[len - 2]
      : lastEntry.action.player === 1
      ? lastEntry
      : null;

  const parts: string[] = [];

  if (prevPlayerEntry) {
    const stateBeforePlayer: GameState = {
      ...state,
      pawns: prevPlayerEntry.prevPawns,
      wallsLeft: prevPlayerEntry.prevWallsLeft,
      walls:
        lastEntry.action.type === 'wall' && prevPlayerEntry !== lastEntry
          ? state.walls.slice(0, -2)
          : state.walls.slice(0, -1),
      currentTurn: 1,
      winner: null,
      history: [],
    };

    try {
      const beforeGrids = buildWallGrids(stateBeforePlayer.walls);
      const d1Before = shortestDistanceGrid(
        stateBeforePlayer.pawns[1].r,
        stateBeforePlayer.pawns[1].c,
        getGoalRow(1),
        beforeGrids.h,
        beforeGrids.v
      );
      const d2Before = shortestDistanceGrid(
        stateBeforePlayer.pawns[2].r,
        stateBeforePlayer.pawns[2].c,
        getGoalRow(2),
        beforeGrids.h,
        beforeGrids.v
      );

      const afterPlayer = applyMove(stateBeforePlayer, prevPlayerEntry.action);
      const afterGrids = buildWallGrids(afterPlayer.walls);
      const d1After = shortestDistanceGrid(
        afterPlayer.pawns[1].r,
        afterPlayer.pawns[1].c,
        getGoalRow(1),
        afterGrids.h,
        afterGrids.v
      );
      const d2After = shortestDistanceGrid(
        afterPlayer.pawns[2].r,
        afterPlayer.pawns[2].c,
        getGoalRow(2),
        afterGrids.h,
        afterGrids.v
      );

      if (prevPlayerEntry.action.type === 'pawn') {
        if (d1After < d1Before) {
          parts.push(pick(PLAYER_GOOD_PAWN_PRAISE, seed));
        } else {
          parts.push(pick(PLAYER_SIDE_PAWN_COMMENT, seed + 1));
        }
      } else {
        const oppGain = d2After - d2Before;
        const selfLoss = d1After - d1Before;
        const net = oppGain - selfLoss;
        if (oppGain >= 2 && net >= 2) {
          parts.push(pick(PLAYER_GREAT_WALL_PRAISE, seed));
        } else if (oppGain >= 1 && net >= 1) {
          parts.push(pick(PLAYER_OK_WALL_COMMENT, seed));
        } else {
          parts.push(pick(PLAYER_WEAK_WALL_FEEDBACK, seed));
        }
      }
    } catch {
      // Safe fallback
    }
  }

  if (lastEntry.action.player === 2) {
    if (lastEntry.action.type === 'pawn') {
      parts.push(pick(COACH_MOVE_EXPLANATIONS_PAWN, seed + 2));
    } else {
      parts.push(pick(COACH_MOVE_EXPLANATIONS_WALL, seed + 3));
    }
  }

  return parts.join(' ');
}

function findDangerousOpponentWall(
  state: GameState,
  d1Base: number,
  d2Base: number
): { wall: WallPlacement; p1Penalty: number; netGainForOpp: number } | null {
  if (state.wallsLeft[2] <= 0) return null;

  const { h, v } = buildWallGrids(state.walls);
  let bestWall: WallPlacement | null = null;
  let bestScore = -999;
  let bestPenalty = 0;
  let bestNet = 0;

  for (let r = 0; r < WALL_GRID_SIZE; r++) {
    for (let c = 0; c < WALL_GRID_SIZE; c++) {
      for (const orientation of ['H', 'V'] as const) {
        const w: WallPlacement = { r, c, orientation };
        const check = validateWallPlacementFromGrids(
          w,
          state.pawns[1],
          state.pawns[2],
          state.wallsLeft[2],
          h,
          v
        );
        if (!check.valid) continue;

        const idx = r * WALL_GRID_SIZE + c;
        if (orientation === 'H') h[idx] = 1;
        else v[idx] = 1;

        const newD1 = shortestDistanceGrid(state.pawns[1].r, state.pawns[1].c, getGoalRow(1), h, v);
        const newD2 = shortestDistanceGrid(state.pawns[2].r, state.pawns[2].c, getGoalRow(2), h, v);

        if (orientation === 'H') h[idx] = 0;
        else v[idx] = 0;

        const p1Penalty = newD1 - d1Base;
        const oppLoss = newD2 - d2Base;
        const net = p1Penalty - oppLoss;
        const score = net * 10 + p1Penalty;
        if (p1Penalty >= 2 && net >= 2 && score > bestScore) {
          bestScore = score;
          bestWall = w;
          bestPenalty = p1Penalty;
          bestNet = net;
        }
      }
    }
  }

  if (!bestWall) return null;
  return { wall: bestWall, p1Penalty: bestPenalty, netGainForOpp: bestNet };
}

export function buildCoachAdvice(
  state: GameState,
  includeSuggestedMove = true
): CoachAdvice {
  const { h, v } = buildWallGrids(state.walls);
  const d1 = shortestDistanceGrid(state.pawns[1].r, state.pawns[1].c, getGoalRow(1), h, v);
  const d2 = shortestDistanceGrid(state.pawns[2].r, state.pawns[2].c, getGoalRow(2), h, v);
  const w1 = state.wallsLeft[1];
  const w2 = state.wallsLeft[2];

  const seed =
    state.moveCount * 7 +
    state.pawns[1].r * 13 +
    state.pawns[1].c * 19 +
    state.pawns[2].r * 23 +
    state.walls.length * 31;

  if (state.winner === 1) {
    return {
      situationTag: 'victory',
      situationLabel: 'Victoire',
      headline: 'Partie gagnée !',
      commentary: pick(VICTORY_COACH_DIALOGUES, seed),
      recommendationText: 'Vous avez atteint la ligne 9 en premier.',
      extraTip: 'Essayez un niveau d’entraîneur supérieur pour corser le défi.',
      suggestedMove: null,
      visuals: {
        solutionMove: null,
        alternativeIdea: null,
        alternativeText: '',
        threatCells: [],
        threatText: '',
        dangerWallHint: null,
        problemWallText: '',
      },
    };
  }

  if (state.winner === 2) {
    return {
      situationTag: 'defeat',
      situationLabel: 'Bilan de fin',
      headline: 'L’Entraîneur l’emporte',
      commentary: pick(DEFEAT_COACH_DIALOGUES, seed),
      recommendationText: 'Utilisez « Rejouer » pour retenter votre chance.',
      extraTip: 'Surveillez toujours les murs qui rapportent au moins +2 cases.',
      suggestedMove: null,
      visuals: {
        solutionMove: null,
        alternativeIdea: null,
        alternativeText: '',
        threatCells: [],
        threatText: '',
        dangerWallHint: null,
        problemWallText: '',
      },
    };
  }

  if (state.drawReason === 'threefold_repetition') {
    return {
      situationTag: 'draw_repetition',
      situationLabel: 'Match nul',
      headline: 'Match nul par triple répétition',
      commentary: pick(DRAW_REPETITION_DIALOGUES, seed),
      recommendationText: 'La même configuration exacte est revenue 3 fois.',
      extraTip: 'Utilisez un mur pour rompre la symétrie lors de la prochaine partie.',
      suggestedMove: null,
      visuals: {
        solutionMove: null,
        alternativeIdea: null,
        alternativeText: '',
        threatCells: [],
        threatText: '',
        dangerWallHint: null,
        problemWallText: '',
      },
    };
  }

  const dr = Math.abs(state.pawns[1].r - state.pawns[2].r);
  const dc = Math.abs(state.pawns[1].c - state.pawns[2].c);
  const validMoves = getValidPawnMoves(state, 1);
  const hasDiagonalJump =
    dr + dc === 1 &&
    validMoves.some(
      (m) => Math.abs(m.r - state.pawns[1].r) === 1 && Math.abs(m.c - state.pawns[1].c) === 1
    );
  const hasJump =
    dr + dc === 1 &&
    validMoves.some(
      (m) =>
        Math.abs(m.r - state.pawns[1].r) + Math.abs(m.c - state.pawns[1].c) === 2 ||
        (Math.abs(m.r - state.pawns[1].r) === 1 && Math.abs(m.c - state.pawns[1].c) === 1)
    );
  const onEdgeCol = state.pawns[1].c === 0 || state.pawns[1].c === 8;

  let situationTag: CoachSituationTag = 'race_even';
  let situationLabel = 'Course équilibrée';
  let baseDialogue = pick(RACE_EVEN_DIALOGUES, seed);

  if (d1 <= 2) {
    situationTag = 'final_sprint';
    situationLabel = 'Sprint final';
    baseDialogue = pick(FINAL_SPRINT_DIALOGUES, seed);
  } else if (d2 <= 2) {
    situationTag = 'urgent_defense';
    situationLabel = 'Défense urgente';
    baseDialogue = pick(URGENT_DEFENSE_DIALOGUES, seed);
  } else if (state.repetitionCount >= 2) {
    situationTag = 'repetition_warning';
    situationLabel = 'Répétition (2/3)';
    baseDialogue = pick(REPETITION_WARNING_DIALOGUES, seed);
  } else if (hasDiagonalJump) {
    situationTag = 'diagonal_jump';
    situationLabel = 'Saut diagonal';
    baseDialogue = pick(DIAGONAL_JUMP_DIALOGUES, seed);
  } else if (hasJump) {
    situationTag = 'jump_opportunity';
    situationLabel = 'Saut disponible';
    baseDialogue = pick(JUMP_DIALOGUES, seed);
  } else if (state.moveCount <= 3) {
    situationTag = 'opening';
    situationLabel = 'Ouverture';
    baseDialogue = pick(OPENING_DIALOGUES, seed);
  } else if (w1 <= 2 && w2 > w1) {
    situationTag = 'low_walls';
    situationLabel = 'Réserve faible';
    baseDialogue = pick(LOW_WALLS_DIALOGUES, seed);
  } else if (onEdgeCol) {
    situationTag = 'edge_corridor';
    situationLabel = 'Bordure risquée';
    baseDialogue = pick(EDGE_CORRIDOR_DIALOGUES, seed);
  } else if (w1 >= w2 + 3) {
    situationTag = 'wall_advantage';
    situationLabel = 'Avantage murs';
    baseDialogue = pick(WALL_ADVANTAGE_DIALOGUES, seed);
  } else if (state.walls.length >= 6 && Math.abs(d1 - d2) <= 2) {
    situationTag = 'wall_battle';
    situationLabel = 'Labyrinthe tactique';
    baseDialogue = pick(WALL_BATTLE_DIALOGUES, seed);
  } else if (d1 < d2) {
    situationTag = 'player_ahead';
    situationLabel = 'Vous menez';
    baseDialogue = pick(PLAYER_AHEAD_DIALOGUES, seed);
  } else if (d1 > d2) {
    situationTag = 'player_behind';
    situationLabel = 'À rattraper';
    baseDialogue = pick(PLAYER_BEHIND_DIALOGUES, seed);
  }

  const moveReaction = evaluateLastMovesComment(state, seed);
  const commentary = moveReaction ? `${moveReaction} ${baseDialogue}` : baseDialogue;

  let suggestedMove: MoveAction | null = null;
  let recommendationText = '';
  let extraTip = `Distance actuelle : Vous ${d1} ${d1 > 1 ? 'cases' : 'case'} · Entraîneur ${d2} ${d2 > 1 ? 'cases' : 'case'}.`;

  // Visual problem 1: opponent's next 2 critical squares along shortest path
  const oppPath = getShortestPath(state.pawns[2], getGoalRow(2), state.walls);
  const threatCells = oppPath ? oppPath.slice(1, 3) : [];
  const threatText =
    threatCells.length > 0
      ? `Menace adverse : l'Entraîneur vise ${threatCells.map(formatCoordLabel).join(' → ')} (${d2} ${d2 > 1 ? 'cases' : 'case'} du but).`
      : '';

  // Visual problem 2: dangerous wall trap opponent could place on our path
  const dangerTrap =
    includeSuggestedMove && state.currentTurn === 1
      ? findDangerousOpponentWall(state, d1, d2)
      : null;
  const dangerWallHint = dangerTrap ? dangerTrap.wall : null;
  const problemWallText = dangerTrap
    ? `Faille possible : un mur ${dangerTrap.wall.orientation === 'H' ? 'horizontal' : 'vertical'} adverse en ${formatCoordLabel({ r: dangerTrap.wall.r, c: dangerTrap.wall.c })} vous coûterait +${dangerTrap.p1Penalty} cases.`
    : '';

  let alternativeIdea: MoveAction | null = null;
  let alternativeText = '';

  if (includeSuggestedMove && state.currentTurn === 1) {
    suggestedMove = computeAIMove(state, 9, 260);
    if (suggestedMove.type === 'pawn') {
      recommendationText = `Solution optimale : ${describeMove(suggestedMove)}.`;
      const after = applyMove(state, suggestedMove);
      const afterGrids = buildWallGrids(after.walls);
      const newD1 = shortestDistanceGrid(after.pawns[1].r, after.pawns[1].c, getGoalRow(1), afterGrids.h, afterGrids.v);
      if (newD1 < d1) {
        extraTip = `Ce déplacement ramène votre trajet à ${newD1} ${newD1 > 1 ? 'cases' : 'case'} sans dépenser de mur.`;
      }

      // Find best alternative wall idea to visualize a defensive/blocking option
      const altWall = findBestAlternativeWall(state, d1, d2);
      if (altWall) {
        alternativeIdea = altWall.move;
        alternativeText = `Idée alternative : ${describeMove(altWall.move)} (+${altWall.oppGain} ${altWall.oppGain > 1 ? 'cases' : 'case'} pour l'adversaire).`;
      }
    } else {
      recommendationText = `Solution optimale : ${describeMove(suggestedMove)}.`;
      const after = applyMove(state, suggestedMove);
      const afterGrids = buildWallGrids(after.walls);
      const newD2 = shortestDistanceGrid(after.pawns[2].r, after.pawns[2].c, getGoalRow(2), afterGrids.h, afterGrids.v);
      const gain = newD2 - d2;
      if (gain > 0) {
        extraTip = `Ce mur rallonge le trajet adverse de +${gain} ${gain > 1 ? 'cases' : 'case'} (${d2} → ${newD2}).`;
      }

      // Alternative: best pawn advance (if player wants to save walls)
      const altPawn = findBestPawnAdvance(state);
      if (altPawn) {
        alternativeIdea = altPawn.move;
        alternativeText = `Idée alternative (économiser vos murs) : ${describeMove(altPawn.move)} (trajet à ${altPawn.newDist} ${altPawn.newDist > 1 ? 'cases' : 'case'}).`;
      }
    }
  }

  return {
    situationTag,
    situationLabel,
    headline: `${situationLabel} · J1 (${d1}c) vs Entr. (${d2}c)`,
    commentary,
    recommendationText,
    extraTip,
    suggestedMove,
    visuals: {
      solutionMove: suggestedMove,
      alternativeIdea,
      alternativeText,
      threatCells,
      threatText,
      dangerWallHint,
      problemWallText,
    },
  };
}
