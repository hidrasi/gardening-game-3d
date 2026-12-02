# Kebun Senja — Taman Nusantara

[![Bounty](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Rank](https://make.fun/badge/best-gardening-game-20261201-2200/hidrasi/gardening-game-3d/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Reward](https://make.fun/badge/best-gardening-game-20261201-2200/hidrasi/gardening-game-3d/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

Game berkebun 3D: kamu Sari, pekebun di taman kaki bukit. Tanam cabai, tomat,
wortel, jagung, dan labu di 8 bed kebun; siram dengan ember, panen saat matang,
dan jual di lapak pasar. Waspadai ulat yang mengincar tanaman matang — dan
manfaatkan hujan yang menyiram gratis. Capai 500 koin dalam satu musim untuk
gelar Panen Raya!

## Cara main

- **WASD** jalan · **Shift** lari · **E** tanam / panen / jual (kontekstual)
- **Q** siram bed · **F** isi ember di sumur · **B** beli benih di pasar
- **1-5** pilih benih (cabai, tomat, wortel, jagung, labu)
- **Klik / Spasi** usir ulat · **Seret mouse** putar kamera · **M** suara · **P** jeda

Skor = koin yang diraup + hasil panen. Tiap tanaman punya jadwal tumbuh dan
harga jual sendiri; tiap musim punya pengalinya: Musim Hujan mempercepat tumbuh,
Musim Kemarau mengeringkan tanah lebih cepat, Musim Panen menaikkan harga jual
1,5x. Satu musim = 7 hari; di akhir musim, lanjut ke musim berikutnya atau
mulai dari awal.

## Teknologi

Three.js r160 (vendored) dengan shadow map 2048, langit prosedural + peta
lingkungan, fog, ACES, UnrealBloom + Bokeh depth of field. Semua seni digambar
dari kode, semua suara disintesis WebAudio, tanpa request jaringan saat bermain.
