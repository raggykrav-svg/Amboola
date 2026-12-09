# GOLD TIDE character voices

Made for the game with ElevenLabs text to speech (model Eleven v4, premade voices), December 2026. Each
character's lines were generated in one take and cut into one clip per line (`v_<id>.mp3`, mono 64 kbps).
`index.json` maps an id to its clip: the id is an FNV-1a hash of `speaker|line text` (see `src/audio/voices.js`),
so a clip plays wherever that speaker says that exact line. If a line's text changes, its clip stops playing until
it is recorded again. Each entry also names the mission (`m`) and line key (`k`) it was made for.

Not voiced: objectives and narration, text messages, the player's own lines, and TV, radio and audio-tour chatter.

| Voice | Speakers (lines) |
| --- | --- |
| Sarah | Camila (17) |
| Bill | Wade (16), Wade (on the desk phone) (1), Man at slip 14 (1) |
| Callum | Rooker (9) |
| Matilda | Inez Ruiz (6) |
| Laura | Dolly Paredes (5) |
| Eric | Dr. Samir Padilla (4) |
| George | Julian Mora (3), Unknown (soft voice) (2) |
| Roger | Hector Vale (4), Concession manager (1), Nets (1), Tasos "Nets" Bell (1) |
| Bella | Tía Rivas (3), Ward Clinic (1) |
| Adam | Palladium Ward (5), "Billing" investigator (2), Officer Delgado (1) |
| Daniel | Marin Voss (2) |
| Lily | Lourdes Chen (2), Solicitor (1) |
| Liam | Benny Salas (2), Cody Pruitt (2) |
| Jessica | Intern (3), Nurse Adela (1) |
| Alice | Rosa (2), April Whitcomb (1) |
| Will | Mateo (2), Mateo (voicemail) (1), Night clerk (1) |
| Brian | Donor (2), Gil Faraday (2) |
| Harry | Marina Security (4), Protection crew (2), Palmetto Kings (3) |
| Charlie | Ilario (3), Pills (1) |
| Chris | Danny (2), Ronnie Ash (1) |
