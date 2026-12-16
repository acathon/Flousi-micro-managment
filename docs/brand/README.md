# Flousi — charte graphique « Mandarine Pop »

![Planche de la marque](brand-board.png)

Flousi est un outil personnel de micro-finance au quotidien : on entre son salaire, l'app calcule un budget par jour, suit les dépenses, lit les tickets de caisse et donne des conseils simples, calculés sur le téléphone. Cette charte décrit comment l'app doit avoir l'air et parler. Elle s'applique à l'app, aux widgets Android, à l'icône et aux visuels du dépôt.

Inspirations retenues : la carte sombre et les aplats vifs de « Pop violet », le bleu franc de « Bleu électrique », la couleur mandarine et les ombres chaudes de « Mandarine ». Rien n'est copié d'un projet existant.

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

**Construction.** Le symbole reprend l'élément central de l'app : l'anneau du budget du jour (mandarine), le point du jour (citron vert) au bout de l'anneau, et un « f » blanc qui sort de l'ouverture. Fond Nuit indigo.

- Fichiers : [`icon-foreground.svg`](icon-foreground.svg) (symbole seul, grille 108 × 108 des icônes adaptatives Android), [`icon-full-square.svg`](icon-full-square.svg) (avec fond), [`logo-tile.svg`](logo-tile.svg) (tuile arrondie), [`logo-tile-512.png`](logo-tile-512.png).
- **Zone de sécurité Android** : tout le symbole tient dans le cercle central de 66 dp ; l'anneau a un rayon extérieur de 29 dp.
- **Marge** autour de la tuile : au moins un quart de sa largeur.
- **Taille minimale** : 24 px pour la tuile. En dessous, utiliser l'anneau seul.
- **Logotype** : « Flousi. » en Bricolage Grotesque ExtraBold (800), largeur 88 %, Nuit indigo, le point final en mandarine.

**À ne pas faire** : changer les couleurs du symbole, ajouter un contour, tourner l'anneau, mettre la tuile sur un fond mandarine, écrire « FLOUSI » en capitales.

---

## 3. Couleurs

Les jetons vivent dans `app/src/styles.scss` (`:root`). Les widgets utilisent les mêmes valeurs dans `res/values/widget_colors.xml` et `res/values-night/widget_colors.xml`.

### Couleurs principales

| Nom | Hex | Jeton | Rôle |
| --- | --- | --- | --- |
| Mandarine | `#FF6A1A` | `--brand` | Actions, anneau du jour, onglet actif, barre d'aujourd'hui. |
| Nuit indigo | `#1D1537` | `--ink` | Texte, carte héros, segment choisi, dépenses au-dessus du budget. |
| Crème | `#FFF6EC` | `--ground` | Fond de l'app et de l'écran de démarrage. |
| Électrique | `#3B5BFF` | `--blue` | Épargne, tout ce qui est « à l'abri ». |
| Citron vert | `#C8F169` | `--lime` | Petites victoires : statut « dans le budget » sur fond sombre, série, bandeau de nouveau mois. |

### Couleurs de soutien

| Nom | Hex | Jeton | Rôle |
| --- | --- | --- | --- |
| Mandarine foncée | `#A63C05` | `--brand-deep` | Texte mandarine sur fond clair (le mandarine pur ne passe pas en texte). |
| Pêche pâle | `#FFE4D1` | `--brand-tint` | Astuces, fonds d'icônes. |
| Pêche | `#FFC7A3` | `--peach`, `--under` | Jours sous le budget, reste du salaire. |
| Électrique foncé | `#2A3FD1` | `--blue-deep`, `--ok` | Texte « bon » (montants épargnés, statut OK sur fond clair). |
| Violet | `#8B5CF6` | `--violet` | Catégorie Shopping, accent secondaire. |
| Lavande | `#B9B2D6` | `--lavender` | Factures, texte secondaire sur fond sombre. |
| Encre 2 / Doux | `#463F5E` / `#6E6884` | `--ink-2`, `--soft` | Texte secondaire. |
| Lignes | `#F5ECE2` / `#EADBCB` | `--line`, `--border` | Séparateurs. |

### États

| État | Texte | Fond |
| --- | --- | --- |
| Dans le budget | `#2A3FD1` | `#E3E8FF` (sur carte sombre : Nuit sur Citron vert) |
| Attention (trop dépensé aujourd'hui) | `#9A5200` | `#FFF0D6` |
| Dépassé (budget du mois) | `#B4233F` | `#FFE3E8` ; anneau `#E5384F` |

### Catégories (graphiques et widget du mois)

| Catégorie | Couleur | Tuile d'icône |
| --- | --- | --- |
| Courses | `#FF6A1A` | `#FFE4D1` / `#A63C05` |
| Café & resto | `#FFB547` | `#FFEFD6` / `#8A5300` |
| Shopping | `#8B5CF6` | `#EDE6FF` / `#5B34C9` |
| Transport | `#3B5BFF` | `#E3E8FF` / `#2A3FD1` |
| Santé | `#14B8A6` | `#D9F5F1` / `#0B766B` |
| Autre | `#B9B2D6` | `#EFEDF6` / `#463F5E` |

### Contrastes vérifiés (WCAG 2.1)

| Paire | Rapport |
| --- | --- |
| Nuit sur Crème | 16,2 : 1 |
| Nuit sur Mandarine (boutons) | 6,0 : 1 |
| Blanc sur Mandarine | 2,9 : 1 — **interdit pour du texte** |
| Mandarine foncée sur Crème | 5,1 : 1 |
| Doux sur blanc | 5,3 : 1 |
| Électrique foncé sur Électrique pâle | 6,3 : 1 |
| Blanc sur Nuit | 17,3 : 1 |

Règle : sur un bouton mandarine, le texte est toujours **Nuit indigo**, jamais blanc.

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

### Ombres chaudes, en couches

Les ombres sont teintées mandarine ou indigo, jamais grises. Chacune a deux couches : une ombre courte et nette, une ombre longue et diffuse.

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `--shadow-card` | `0 1px 2px rgba(29,21,55,.04), 0 12px 28px -14px rgba(166,60,5,.22)` | Cartes, puces, champs, lignes de liste. |
| `--shadow-pop` | `0 2px 4px rgba(29,21,55,.06), 0 20px 40px -16px rgba(255,106,26,.38)` | Éléments mis en avant. |
| `--shadow-ink` | `0 2px 6px rgba(29,21,55,.18), 0 22px 40px -18px rgba(29,21,55,.6)` | Carte héros, badge du Coach. |
| `--shadow-brand` | `0 10px 22px -8px rgba(255,106,26,.6), inset 0 -3px 0 rgba(29,21,55,.1)` | Boutons et puces mandarine (lueur + petite épaisseur). |

### Rayons

- Cartes : 28 px (`--r-card`). Lignes de liste : 20 px. Tuiles et champs : 16–18 px. Boutons et puces : en pilule.
- Barre d'onglets flottante : 28 px, avec un bouton « + » mandarine qui dépasse de 14 px.

### Mouvement

- Cartes : apparition 280 ms, montée de 8 px, courbe `cubic-bezier(.2,.8,.2,1)`.
- Barres : croissance 420 ms. Chiffres : compteur animé.
- Tout est coupé si le téléphone demande moins d'animations (`prefers-reduced-motion`).

---

## 6. Composants

| Composant | Règle |
| --- | --- |
| **Carte héros** (`.card.hero`) | Une seule par écran, fond Nuit, halo mandarine en haut à droite. Porte le chiffre principal (budget du jour, série du Coach). |
| **Carte** (`.card`) | Blanc, rayon 28, `--shadow-card`, pas de bordure. |
| **Bouton principal** (`.btn-primary`) | Mandarine, texte Nuit, `--shadow-brand`. Un seul par écran. |
| **Bouton secondaire** (`.btn-outline`) | Blanc avec ombre de carte. `.btn-dark` pour une action forte sur fond clair. |
| **Puces** (`.chip`) | Blanches avec ombre ; choisie = Nuit. Catégories choisies : `.chip.brand` (mandarine). |
| **Segment** (`.segment`) | Fond sable `#F6E9DC`, option choisie en Nuit avec texte blanc. |
| **Champs** (`.field-box`) | Blancs, ombre de carte, bord mandarine de 2 px au focus. |
| **Statut** (`.status`) | Pilule ; couleurs de la section États. |
| **Lignes de dépense** (`.row`) | Chaque ligne est une petite carte ; tuile d'icône teintée par catégorie (`.cat-*`). |
| **Barre d'onglets** | Flottante, blanche, ombre indigo. Onglet actif : texte Nuit gras + trait mandarine au-dessus. |
| **Coach** | Accroche en dégradé pêche → bleu pâle sur l'écran du jour ; écran dédié avec série, défi du jour (carte en pointillés pêche) et remarques. |

### Graphiques

- Anneau du jour : mandarine sur piste blanche à 12 % (carte sombre). Dépassement : anneau plein `#E5384F`.
- Barres : pêche = sous le budget, Nuit = au-dessus, mandarine avec lueur = aujourd'hui, pointillés = hors du mois.
- Répartition du salaire : Électrique (épargne), Lavande (factures), Nuit (dépensé), Pêche (reste).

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

- Icône adaptative : fond `#1D1537` (`values/ic_launcher_background.xml`), symbole `mipmap-*/ic_launcher_foreground.png` (et sa version vectorielle `drawable-v24/ic_launcher_foreground.xml`), calque monochrome `drawable/ic_launcher_monochrome.xml` pour les icônes à thème d'Android 13+.
- Icônes anciennes : `mipmap-*/ic_launcher.png` (tuile arrondie) et `ic_launcher_round.png` (rond).
- Écran de démarrage : crème, tuile + logotype, `drawable*/splash.png`.
- Widgets : les noms de couleurs `widget_green*` sont gardés pour ne pas toucher aux mises en page ; ils portent maintenant le mandarine. Mode nuit : fond Nuit indigo, mandarine plus clair `#FF7A2E`.

---

## 9. Régénérer les visuels

Les PNG (icônes, écrans de démarrage, planche, captures) ont été rendus depuis les SVG et le HTML de ce dossier avec un Chromium sans écran. La planche se régénère en ouvrant [`brand-board.html`](brand-board.html) à 1600 px de large.
