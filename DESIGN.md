# Hitbox — direction du site (démo Ponti'Com, 21/12/2026)

Sources : logo réel (lunettes, lettres ondulées grunge, triangle play jaune, rond magenta), profil @hitboxbar
(flyers rouge et noir, un thème par soir, « Ambiance live et DJ tous les jours », « Cocktails créatifs »,
ouvert mar-sam 19 h-1 h, 20 av. Jean Galmot). Annuaire Boutic : « Le bar qu'il est pas pareil ! ».

## Couleurs (tirées du logo et des flyers, pas d'un preset)
- Encre `#1d1b1b` : le noir des lettres du logo, fond de nuit
- Craie `#f5f0e6` : le blanc cassé du logo détouré, texte
- Rouge flyer `#c8141e` : fond des affiches de soirée (Xmas, Killer Rock)
- Jaune play `#f6e10b` : le triangle du logo, action principale uniquement
- Magenta point `#e5007d` : le rond du logo, état « en cours » / ce soir

## Typo
Public Sans (fournie par taste-skill, OFL) : 850-900 serré pour les affiches de soirée, 400 pour le texte.
La marque, c'est le logo lui-même (image détourée), jamais recomposé en police.

## Mise en page
- Ouverture « threshold » : le mot HITBOX monte le long du montant gauche comme sur une porte, la scène 3D occupe
  l'embrasure, le lien Réserver sur le seuil.
- La scène 3D (three.js) rejoue les lunettes du logo : deux verres, les vagues, le triangle jaune et le rond
  magenta qui flottent. Elle suit le doigt / la souris et se resserre au défilement (GSAP ScrollTrigger).
  C'est le seul moment spectaculaire ; le reste est calme.
- Programme de la semaine en lignes (jour, thème, DJ, horaires), pas en cartes.
- Flyers en bande horizontale pilotée par le défilement (pin GSAP), photos de soirées en grille serrée.
- Réservation directement dans la page, le billet revient à côté du bouton final.

## Interdits
Pas d'eyebrow en capitales, pas de 01/02, pas de trio de cartes, pas de glow néon, pas de « Drink hard »
(loi Évin) : le slogan du logo est coupé.
