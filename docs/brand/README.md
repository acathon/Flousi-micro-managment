# Flousi — charte graphique « Pop électrique »

> **Décembre 2026 : l'app passe à la palette « Menthe ».** Mise en page : un bandeau menthe en haut de l'écran, une grande feuille arrondie qui monte dessus, des onglets et une barre du bas en pastilles. Le ton, la typo (Rubik, qui a l'arabe, et Bricolage Grotesque) et le logo restent ceux décrits plus bas ; seules les couleurs changent. Les images de cette page montrent encore la version bleue.
>
> | Rôle | Couleur |
> | --- | --- |
> | Menthe (marque, bandeau) | `#00D09E` |
> | Texte sur menthe et texte principal (vert nuit) | `#093030` |
> | Fond, feuille | `#F1FFF3` |
> | Pastilles, champs, pistes | `#DFF7E2` |
> | Texte de marque sur fond clair | `#00795C` |
> | Argent qui sort, remises (océan) | `#0068FF` |
> | Épargne | `#3299FF` |
> | Blocs sombres (scan, progression) | `#052224` |
>
> Le blanc ne va pas sur la menthe : il se lit mal. Le texte y est en vert nuit (7,6:1).

![Planche de la marque](brand-board.png)

Flousi est un outil personnel de micro-finance au quotidien : on entre son salaire, l'app calcule un budget par jour, suit les dépenses, lit les tickets de caisse et donne des conseils simples, calculés sur le téléphone. Cette charte décrit comment l'app doit avoir l'air et parler. Elle s'applique à l'app, aux widgets Android, à l'icône et aux visuels du dépôt.

Inspirations retenues : les deux directions choisies au premier tour, « Bleu électrique » (grands aplats bleu franc, très grands chiffres) et « Pop violet » (bleu nuit, citron, violet, formes rondes). Elle remplace « Mandarine Pop » (version 0.2.0). Rien n'est copié d'un projet existant.

---

## 1. Personnalité

| Flousi est… | Flousi n'est pas… |
| --- | --- |
| **Chaleureux** : on parle comme un ami qui s'y connaît. | Paternaliste ou moralisateur. |
| **Clair** : un chiffre principal par écran, en grand. | Un tableau de bord de banque. |
| **Énergique** : couleurs franches, formes rondes. | Criard : une seule couleur vive domine à la fois. |
| **Discret** : tout reste sur le téléphone. | Une app qui collecte ou envoie des données. |

### Ton de voix

- On tutoie, en phrases courtes. On donne le chiffre, puis ce qu'il veut dire.
- On encourage sans juger : « Il te reste 26 DT aujourd'hui », pas « Attention, tu dépenses trop ».
- Un dépassement se dit calmement, avec une action possible : « Rythme trop rapide. Dépense environ 4 DT de moins par jour pour finir le mois. »
- Le Coach n'est pas présenté comme une IA en ligne : ce sont des calculs simples, faits sur le téléphone, et on le dit.

| | Français | العربية | English |
| --- | --- | --- | --- |
| Accueil | Bonjour | مرحبا | Hello |
| Budget | 26,883 DT restants | 26,883 د.ت متبقية | 26.883 DT left |
| Coach | 8 jours de suite sous le budget | 8 أيام متتالية تحت الميزانية | 8 days in a row under budget |

---

## 2. Logo

![Logo](logo-tile-512.png)

**Construction.** Le symbole reprend l'élément central de l'app : l'anneau du budget du jour (citron), le point du jour (bleu nuit) au bout de l'anneau, et un « f » blanc qui sort de l'ouverture. Fond Électrique.

- Fichiers : [`icon-foreground.svg`](icon-foreground.svg) (symbole seul, grille 108 × 108 des icônes adaptatives Android), [`icon-full-square.svg`](icon-full-square.svg) (avec fond), [`logo-tile.svg`](logo-tile.svg) (tuile arrondie), [`logo-tile-512.png`](logo-tile-512.png).
- **Zone de sécurité Android** : tout le symbole tient dans le cercle central de 66 dp ; l'anneau a un rayon extérieur de 29 dp.
- **Marge** autour de la tuile : au moins un quart de sa largeur.
- **Taille minimale** : 24 px pour la tuile. En dessous, utiliser l'anneau seul.
- **Logotype** : « Flousi. » en Bricolage Grotesque ExtraBold (800), largeur 75 %, Bleu nuit, le point final en Électrique.

**À ne pas faire** : changer les couleurs du symbole, ajouter un contour, tourner l'anneau, mettre la tuile sur un fond bleu vif, écrire « FLOUSI » en capitales.

---

## 3. Couleurs

Les jetons vivent dans `app/src/styles.scss` (`:root`). Les widgets utilisent les mêmes valeurs dans `res/values/widget_colors.xml` et `res/values-night/widget_colors.xml`.

### Couleurs principales

| Nom | Hex | Jeton | Rôle |
| --- | --- | --- | --- |
| Électrique | `#3B5BFF` | `--brand` | Carte héros, actions, onglet actif, dépensé, case du jour du calendrier. |
| Bleu nuit | `#11163A` | `--ink` | Texte, segment choisi, contour du jour dans le calendrier. |
| Brume | `#F3F5FF` | `--ground` | Fond de l'app et de l'écran de démarrage. |
| Citron | `#C8F169` | `--lime` | Anneau du jour, statut « dans le budget », série du Coach, remises. |
| Violet | `#8B5CF6` | `--violet` | Épargne, catégorie Shopping, jour choisi dans le calendrier. |

### Couleurs de soutien

| Nom | Hex | Jeton | Rôle |
| --- | --- | --- | --- |
| Électrique foncé | `#2A3FD1` | `--brand-deep`, `--ok` | Texte bleu sur fond clair. |
| Électrique pâle | `#E3E8FF` | `--brand-tint` | Astuces, fonds d'icônes, lien vers le Coach. |
| Ciel | `#B9C6FF` | `--sky`, `--under` | Jours sous le budget, pointillés du défi. |
| Violet foncé / pâle | `#5B34C9` / `#EDE6FF` | `--violet-deep`, `--violet-tint` | Texte et fonds violets. |
| Lavande | `#B6BBD8` | `--lavender` | Factures. |
| Encre 2 / Doux | `#3A3F66` / `#646A8F` | `--ink-2`, `--soft` | Texte secondaire. |
| Lignes | `#E7EAFA` / `#D5DBF5` | `--line`, `--border` | Séparateurs. |

### États

| État | Texte | Fond |
| --- | --- | --- |
| Dans le budget | `#2A3FD1` | `#E3E8FF` (sur la carte bleue : Bleu nuit sur Citron) |
| Attention (trop dépensé aujourd'hui) | `#9A5200` | `#FFF0D6` |
| Dépassé (budget du mois) | `#B4233F` | `#FFE3E8` ; anneau et cases `#E5384F` |

### Catégories (graphiques et widget du mois)

| Catégorie | Couleur | Tuile d'icône |
| --- | --- | --- |
| Courses | `#3B5BFF` | `#E3E8FF` / `#2A3FD1` |
| Café & resto | `#FFB547` | `#FFEFD6` / `#8A5300` |
| Shopping | `#8B5CF6` | `#EDE6FF` / `#5B34C9` |
| Transport | `#9BD23C` | `#E6F7C9` / `#3F5A00` |
| Santé | `#14B8A6` | `#D9F5F1` / `#0B766B` |
| Autre | `#B6BBD8` | `#ECEEF8` / `#3A3F66` |

### Contrastes vérifiés (WCAG 2.1)

| Paire | Rapport |
| --- | --- |
| Bleu nuit sur Brume | 16,1 : 1 |
| Blanc sur Électrique (boutons, carte héros) | 5,1 : 1 |
| Bleu nuit sur Citron (statut, remises) | 13,5 : 1 |
| Électrique foncé sur blanc | 7,7 : 1 |
| Doux sur blanc | 5,2 : 1 |
| Électrique foncé sur Électrique pâle | 6,3 : 1 |

Règle : sur un aplat Électrique, le texte est blanc ; sur du Citron, il est Bleu nuit.

---

## 4. Typographie

Les deux polices sont livrées avec l'app (paquets `@fontsource-variable`), elles marchent hors ligne.

| Usage | Police | Réglages |
| --- | --- | --- |
| Interface (FR, EN, AR) | **Rubik** variable | 400 texte, 500 labels, 600 titres de carte et boutons, 700 titres de page. Rubik couvre l'arabe : une seule police pour les trois langues. |
| Chiffres et grands titres | **Bricolage Grotesque** variable | 600 à 800, largeur 88 à 92 %, chiffres tabulaires, interlettrage −0,5 à −1,4 px sur les grands chiffres. |

Classe utilitaire : `.num` (Bricolage, chiffres tabulaires, toujours de gauche à droite, même en arabe).

| Rôle | Taille | Graisse |
| --- | --- | --- |
| Grand chiffre (Coach) | 44 px | 700 |
| Chiffre de l'anneau | 30 px | 700 |
| Titre de page | 24–26 px | 700 |
| Titre de carte | 16 px | 600 |
| Texte | 15 px | 400–500 |
| Légendes | 12–13 px | 500 |

---

## 5. Profondeur, formes, mouvement

### Ombres froides, en couches

Les ombres sont teintées bleu ou bleu nuit, jamais grises. Chacune a deux couches : une ombre courte et nette, une ombre longue et diffuse.

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `--shadow-card` | `0 1px 2px rgba(17,22,58,.04), 0 12px 28px -14px rgba(42,63,209,.22)` | Cartes, puces, champs, lignes de liste. |
| `--shadow-pop` | `0 2px 4px rgba(17,22,58,.06), 0 20px 40px -16px rgba(59,91,255,.38)` | Carte héros, éléments mis en avant. |
| `--shadow-ink` | `0 2px 6px rgba(17,22,58,.18), 0 22px 40px -18px rgba(17,22,58,.6)` | Badge du Coach, bouton sombre. |
| `--shadow-brand` | `0 10px 22px -8px rgba(59,91,255,.6), inset 0 -3px 0 rgba(17,22,58,.14)` | Boutons et puces bleus (lueur + petite épaisseur). |

### Rayons

- Cartes : 28 px (`--r-card`). Lignes de liste : 20 px. Tuiles et champs : 16–18 px. Boutons et puces : en pilule.
- Barre d'onglets flottante : 28 px, avec un bouton « + » bleu qui dépasse de 14 px.

### Mouvement

- Cartes : apparition 280 ms, montée de 8 px, courbe `cubic-bezier(.2,.8,.2,1)`.
- Barres : croissance 420 ms. Chiffres : compteur animé.
- Tout est coupé si le téléphone demande moins d'animations (`prefers-reduced-motion`).

---

## 6. Composants

| Composant | Règle |
| --- | --- |
| **Carte héros** (`.card.hero`) | Une seule par écran, aplat Électrique, texte blanc, halo citron en haut à droite. Porte le chiffre principal (budget du jour, série du Coach). |
| **Carte** (`.card`) | Blanc, rayon 28, `--shadow-card`, pas de bordure. |
| **Bouton principal** (`.btn-primary`) | Électrique, texte blanc, `--shadow-brand`. Un seul par écran. |
| **Bouton secondaire** (`.btn-outline`) | Blanc avec ombre de carte. `.btn-dark` pour une action forte sur fond clair. |
| **Puces** (`.chip`) | Blanches avec ombre ; choisie = Bleu nuit. Catégories choisies : `.chip.brand` (Électrique). |
| **Segment** (`.segment`) | Fond `#E6EAFB`, option choisie en Bleu nuit avec texte blanc. |
| **Champs** (`.field-box`) | Blancs, ombre de carte, bord Électrique de 2 px au focus. |
| **Statut** (`.status`) | Pilule ; couleurs de la section États. |
| **Lignes de dépense** (`.row`) | Chaque ligne est une petite carte ; tuile d'icône teintée par catégorie (`.cat-*`). |
| **Barre d'onglets** | Flottante, blanche, ombre bleu nuit. Onglet actif : texte Bleu nuit gras + trait Électrique au-dessus. |
| **Coach** | Une ligne sur l'écran du jour ; écran dédié avec série, défi du jour (carte en pointillés Ciel) et remarques. |

### Graphiques

- Anneau du jour : Citron sur piste blanche à 22 % (carte bleue). Dépassement : anneau plein `#E5384F`.
- Calendrier des dépenses (Mon mois) : une case par jour du mois de paie, lundi en premier. Plus on dépense, plus le bleu est foncé (`#D3DCFF`, `#8EA2FF`, `#3B5BFF`) ; rouge `#E5384F` au-dessus de la moyenne prévue ; cases à venir en contour. Aujourd'hui est entouré de Bleu nuit, le jour touché de Violet.
- Donut par catégorie : couleurs des catégories ; la catégorie choisie est pleine, les autres à 45 %.
- Répartition du salaire : Violet (épargne), Lavande (factures), Électrique (dépensé), piste (reste).

### Icônes

Icônes au trait maison, grille 24 × 24, trait 2 px (2,2 pour les actions), bouts arrondis, couleur = `currentColor`. Les flèches se retournent en arabe ; les autres non. Nouvelles icônes : `spark` (Coach), `trend`, `trendDown`, `flame`, `target`, `piggy`.

---

## 7. Arabe et sens de lecture

- `html[dir=rtl]` inverse la mise en page avec des propriétés logiques (`inset-inline`, `margin-inline`, `border-start-*`). N'utiliser ni `left` ni `right` dans les nouveaux styles.
- Les montants restent en chiffres occidentaux, de gauche à droite (`.num`).
- Rubik sert pour les trois langues : pas de changement de police au passage en arabe.
- Tester chaque écran en FR, AR et EN avant de valider.

---

## 8. Widgets et icône Android

- Icône adaptative : fond `#3B5BFF` (`values/ic_launcher_background.xml`), symbole `mipmap-*/ic_launcher_foreground.png` (et sa version vectorielle `drawable-v24/ic_launcher_foreground.xml`), calque monochrome `drawable/ic_launcher_monochrome.xml` pour les icônes à thème d'Android 13+.
- Icônes anciennes : `mipmap-*/ic_launcher.png` (tuile arrondie) et `ic_launcher_round.png` (rond).
- Écran de démarrage : Brume, tuile + logotype, `drawable*/splash.png`.
- Widgets : les noms de couleurs `widget_green*` sont gardés pour ne pas toucher aux mises en page ; ils portent maintenant l'Électrique. Mode nuit : fond Bleu nuit, bleu plus clair `#6F87FF`.

---

## 9. Régénérer les visuels

Les PNG (icônes, écrans de démarrage, planche, captures) ont été rendus depuis les SVG et le HTML de ce dossier avec un Chromium sans écran. La planche se régénère en ouvrant [`brand-board.html`](brand-board.html) à 1600 px de large.
