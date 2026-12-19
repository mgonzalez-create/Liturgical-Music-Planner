import { CalendarDatabase, CalendarEntry, DayRank } from '../types';

/**
 * Formato compatible con el sistema original del usuario:
 * "día|rango|título|nota1~nota2"
 * donde rango = 'S' (solemnidad), 'F' (fiesta), '' (normal).
 *
 * Transcrito de litcal_2027_NA_60df137d.pdf (Dic 2026 – Nov 2027, NA Apostolate Houses).
 * NO incluye títulos de canciones inventados: únicamente las indicaciones litúrgicas
 * reales del calendario (Midday Hymn, Compline, Intention, Legionary Anthem E 369,
 * Letanías, Novenas, Te Deum, etc.).
 */
export const LITCAL_2027_RAW: Record<string, string> = {
  '2026-12': `
1||Weekday 1 of Advent|Compline: Alma Redemptoris Mater
2||Weekday 1 of Advent|
3||Saint Francis Xavier, Priest|Litany of the Sacred Heart of Jesus
4||Weekday 1 of Advent|Intention: For the increase, preservation and progress of LC and RC spirit~Votive Mass: The Most Sacred Heart of Jesus (Votive 8 or Solemnity Orations)
5||Weekday 1 of Advent|Midday Hymn: Ave Maris Stella
6|S|Sunday 2 of Advent (B)|
7||Saint Ambrose, Bishop and Doctor of the Church|Pray the Novena before Vespers~Solemn First Vespers in community
8|S|The Immaculate Conception of the Blessed Virgin Mary|US: Patronal Feastday of the USA~CM: In Latin~Community Rosary, Plenary Indulgence~Consecrated Women Founding 1969~Midday Hymn: Ave Maris Stella
9||LC: Saint Juan Diego Cuauhtlatoatzin|
10||LC: Our Lady of Loreto|Midday Hymn: Ave Maris Stella~From BVM Common II (In Advent)
11||Weekday 2 of Advent|
12|F|Our Lady of Guadalupe|Midday Hymn: Ave Maris Stella~Note alternative Readings~Community Rosary, Plenary Indulgence
13|S|Sunday 3 of Advent (B)|Violet or Rose
14||Weekday 3 of Advent|
15||Weekday 3 of Advent|
16||Weekday 3 of Advent|Begin the Novena of Christmas~CM: Offertory daily: Verses of Rorate Caeli
17||December 17|
18||December 18|
19||December 19|Midday Hymn: Ave Maris Stella
20|S|Sunday 4 of Advent (B)|
21||December 21|
22||December 22|
23||December 23|
24||December 24|Pray the Novena before Vespers~Solemn First Vespers in community~Christmas Eve: Mass During the Night (All kneel at: and by the... was incarnate)~Adoration of the Christ Child
25|S|The Nativity of the Lord (Christmas)|CM: In Latin (All kneel at: Et incarnatus est)~Midday Hymn: Christe Redemptor Omnium~Community Rosary, Joyful Mysteries, Plenary Indulgence~Adoration of the Christ Child
26|F|Saint Stephen, The First Martyr|Midday Hymn: Ave Maris Stella
27|F|The Holy Family of Jesus, Mary and Joseph (B)|A Patron of the Legion of Christ (St. John)~Midday Hymn: Cohors Beata Seraphim~Joyful Mysteries of the Rosary
28|F|The Holy Innocents, Martyrs|
29||Octave of the Nativity|
30||Octave of the Nativity|
31||Octave of the Nativity|Sung Te Deum, Plenary Indulgence~After Benediction, Adoration of the Christ Child~Vespers and Compline of Solemnity Eve
`.trim(),

  '2027-01': `
1|S|Solemnity of Mary, The Holy Mother of God|Solemn Blessing 3~World Day of Prayer for Peace~Plenary Indulgence: Veni Creator~Community Rosary, Joyful Mysteries~Adoration of the Christ Child
2||Saint Basil the Great and Saint Gregory Nazianzen, Bishops and Doctors|Midday Hymn: Ave Maris Stella~Vigil Mass
3|S|The Epiphany of the Lord|CM: Solemn Mass in Latin~Intention: In Thanksgiving~Founding of the Legion of Christ 1941~Legionary Consecration~Sung Te Deum~Legionary Anthem E 369~Rosary, Joyful Mysteries (5th: Epiphany of the Lord)~Adoration of the Christ Child
4||US: Saint Elizabeth Ann Seton, Religious|
5||US: Saint John Neumann, Bishop|
6||US NA: Saint André Bessette, Religious|
7||Weekday of Christmas Time|
8||Weekday of Christmas Time|
9||Weekday of Christmas Time|Midday Hymn: Ave Maris Stella
10|F|The Baptism of the Lord (B)|Rosary: Luminous Mysteries~Compline: Alma Redemptoris Mater (Christ Child removed after Compline)
11||Week 1 of Ordinary Time|Compline till Lent: Sub Tuum Praesidium
12||LC: For the Pope|Mass for Various Needs 2, Green
13||LC: The Holy Spirit|Votive 9 A-C, order B~For the general director's intentions
14||Week 1 of Ordinary Time|
15||LC: For Vocations to Religious Life|Mass for Various Needs 14, Green
16||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella~BVM Common I (Queen of Peace)
17|S|Sunday 2 of Ordinary Time (B)|
18||LC: For the Unity of Christians|Begin Week of Prayer for Christian Unity~Plenary Indulgence~Mass for Various Needs 17 A, Green
19||LC: For the Unity of Christians|Mass for Various Needs 17 B, Green
20||LC: For the Unity of Christians|Mass for Various Needs 17 C, Green
21||Saint Agnes, Virgin and Martyr|
22||US NA: For Giving Thanks to God for the Gift of Human Life|Mass for Various Needs 48/1 A, White~Day of Prayer for the Legal Protection of Unborn Children
23||US NA: Saint Marianne Cope, Virgin|Midday Hymn: Ave Maris Stella
24|S|Sunday 3 of Ordinary Time (B) — Sunday of the Word of God|Enthronement of the sacred text
25|F|The Conversion of Saint Paul the Apostle|A Patron of the Legion of Christ~Midday Hymn: Pressi Malorum~Note alternative Readings
26||Saints Timothy and Titus, Bishops|
27||Week 3 of Ordinary Time|
28||Saint Thomas Aquinas, Priest and Doctor of the Church|
29||LC: For the Dead|III B 1-9, order 5~Intention: For † LC and RC members
30||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella~BVM Common I (Gate of Heaven)
31|S|Sunday 4 of Ordinary Time (B)|
`.trim(),

  '2027-02': `
1||LC: For the Pope|Mass for Various Needs 2, Green~Note: Prep candles for Mass tomorrow
2|F|The Presentation of the Lord|Blessing of Candles, Procession or Solemn Entry, Omit Penitential Act~World Day of Prayer for Consecrated Life~Plenary Indulgence~Rosary: Joyful Mysteries~The Decretum Laudis of the Legion of Christ 1965~Midday Hymn: Benedicta Sit~Legionary Consecration and Anthem E 369~Note: Devotional Renewal of Vows on or near this date
3||LC: The Holy Spirit|Votive 9 A-C, order C~For the general director's intentions
4||Week 4 of Ordinary Time|Litany of the Sacred Heart of Jesus
5||Saint Agatha, Virgin and Martyr|Intention: For the increase, preservation and progress of LC and RC spirit~CM: The Most Sacred Heart of Jesus (Votive 8 or Solemnity Orations)
6||Saint Paul Miki and Companions, Martyrs|Midday Hymn: Ave Maris Stella~Intention: In Thanksgiving~CM: Solemn Mass, For Giving Thanks to God (MVN 49 B)
7|S|Sunday 5 of Ordinary Time (B)|
8||Saint Josephine Bakhita, Virgin|World Day of Prayer and Awareness against Human Trafficking
9||LC: For Vocations to Holy Orders|Mass for Various Needs 9, Green
10|S|Ash Wednesday|LC: Offertory and Recessional Songs~Day of fast and abstinence~Compline till Easter: Ave Regina Caelorum~CM: Often Attende Domine
11||Thursday after Ash Wednesday|
12||Friday after Ash Wednesday|Plenary Indulgence (Fridays of Lent)
13||Saturday after Ash Wednesday|Midday Hymn: Ave Maris Stella
14|S|Sunday 1 of Lent (B)|
15||Weekday 1 of Lent|
16||Weekday 1 of Lent|
17||Weekday 1 of Lent|
18||Weekday 1 of Lent|
19||Weekday 1 of Lent|Plenary Indulgence
20||Weekday 1 of Lent|Midday Hymn: Ave Maris Stella
21|S|Sunday 2 of Lent (B)|
22|F|The Chair of Saint Peter the Apostle|Flowers around altar and organ instrumental allowed
23||Weekday 2 of Lent|Collect of Saint Polycarp, Bishop and Martyr
24||Weekday 2 of Lent|
25||Weekday 2 of Lent|
26||Weekday 2 of Lent|Plenary Indulgence
27||Weekday 2 of Lent|Midday Hymn: Ave Maris Stella
28|S|Sunday 3 of Lent (B/A)|Readings Year B (or Year A: Samaritan Woman)
`.trim(),

  '2027-03': `
1||Weekday 3 of Lent|
2||Weekday 3 of Lent|
3||Weekday 3 of Lent|US NA: Collect of St. Katharine Drexel, Virgin
4||Weekday 3 of Lent|Litany of the Sacred Heart of Jesus
5||Weekday 3 of Lent|Intention: For the increase, preservation and progress of LC and RC spirit~Plenary Indulgence
6||Weekday 3 of Lent|Midday Hymn: Ave Maris Stella
7|S|Sunday 4 of Lent (B/A) — Laetare Sunday|Violet or Rose~Flowers and organ instrumental allowed
8||Weekday 4 of Lent|
9||Weekday 4 of Lent|
10||Weekday 4 of Lent|Begin the Novena to Saint Joseph
11||Weekday 4 of Lent|
12||Weekday 4 of Lent|Plenary Indulgence
13||Weekday 4 of Lent|Midday Hymn: Ave Maris Stella
14|S|Sunday 5 of Lent (B/A)|
15||Weekday 5 of Lent|
16||Weekday 5 of Lent|
17||Weekday 5 of Lent|NA: Collect of Saint Patrick, Bishop
18||Weekday 5 of Lent|Pray the Novena before Vespers~Vespers and Compline of Solemnity Eve
19|S|Saint Joseph, Spouse of the Blessed Virgin Mary|A Protector of the Legion of Christ~Superiors Day~CM: Optionally in Latin~Midday Hymn: Caelitum Ioseph~Litany of Saint Joseph~Flowers and organ allowed
20||Weekday 5 of Lent|Midday Hymn: Ave Maris Stella
21|S|Palm Sunday of the Passion of the Lord (B)|
22||Monday of Holy Week|
23||Tuesday of Holy Week|
24||Wednesday of Holy Week|
25|S|Mass of the Lord's Supper|Sacred Paschal Triduum~Transfer of the Most Blessed Sacrament~Plenary Indulgence~Compline: Sunday II
26|S|The Celebration of the Passion of the Lord|Solemn Celebration~Plenary Indulgence
27|S|The Easter Vigil in the Holy Night (B)|Sung Easter Proclamation~Plenary Indulgence~Compline omitted
28|S|Easter Sunday of the Resurrection of the Lord|CM: In Latin~CM: The Sequence is sung~Compline till Ordinary Time: Regina Caeli~Tantum Ergo with Alleluia
29||Within the Octave of Easter|Sequence may be said or sung~Rosary: Glorious Mysteries
30||Within the Octave of Easter|
31||Within the Octave of Easter|
`.trim(),

  '2027-04': `
1||Within the Octave of Easter|Litany of the Sacred Heart of Jesus
2||Within the Octave of Easter|
3||Within the Octave of Easter|Midday Hymn: Ave Maris Stella
4|S|Sunday 2 of Easter (B) — Divine Mercy Sunday|Octave of Easter ends with Vespers
5|S|The Annunciation of the Lord|CM: Nicene Creed sung in Latin (All kneel at: Et incarnatus est)~Midday Hymn: Alma Redemptoris Mater (Advent Oremus)~Community Rosary, Plenary Indulgence~Founding of the Novitiate of the Legion of Christ 1946
6||Weekday 2 of Easter|
7||Saint John Baptist de la Salle, Priest|
8||Weekday 2 of Easter|
9||Weekday 2 of Easter|
10||Weekday 2 of Easter|Midday Hymn: Ave Maris Stella
11|S|Sunday 3 of Easter (B)|
12||Weekday 3 of Easter|
13||Weekday 3 of Easter|
14||Weekday 3 of Easter|
15||Weekday 3 of Easter|
16||Weekday 3 of Easter|
17||Weekday 3 of Easter|Midday Hymn: Ave Maris Stella
18|S|Sunday 4 of Easter (B) — Good Shepherd Sunday|Territorial Director Day~World Day of Prayer for Vocations~Plenary Indulgence
19||Weekday 4 of Easter|
20||Weekday 4 of Easter|
21||Weekday 4 of Easter|
22||Weekday 4 of Easter|
23||Weekday 4 of Easter|
24||Weekday 4 of Easter|Midday Hymn: Ave Maris Stella
25|S|Sunday 5 of Easter (B)|
26||Weekday 5 of Easter|
27||Weekday 5 of Easter|
28||Weekday 5 of Easter|
29||Saint Catherine of Siena, Virgin and Doctor|
30||Weekday 5 of Easter|
`.trim(),

  '2027-05': `
1|F|LC: Saint Joseph the Worker|Midday Hymn: Ave Maris Stella~Founding of the Legion in USA 1965~Intention: In Thanksgiving~CM: Marian Recessional Song daily, if suitable
2|S|Sunday 6 of Easter (B)|
3|F|Saints Philip and James, Apostles|
4||Weekday 6 of Easter|
5||Weekday 6 of Easter|
6||Weekday 6 of Easter|Litany of the Sacred Heart of Jesus (Some US dioceses: Ascension)
7||Weekday 6 of Easter|Intention: For the increase, preservation and progress of LC and RC spirit~CM: The Most Sacred Heart of Jesus~Begin Novena of Pentecost (Offertory: Veni Sancte Spiritus verses)
8||LC: For the Pope|Midday Hymn: Ave Maris Stella~Election of Pope Leo XIV 2025~Mass for Various Needs 2, White
9|S|The Ascension of the Lord (B)|CM: In Latin~World Communications Day~Mother's Day (Some US dioceses: 7th Sunday of Easter)
10||US NA: Saint Damien de Veuster, Priest|
11||Weekday 7 of Easter|
12||Weekday 7 of Easter|
13||LC: Our Lady of Fatima|Midday Hymn: Ave Maris Stella~Proper Collect & Readings
14|F|Saint Matthias, Apostle|
15||Weekday 7 of Easter|Midday Hymn: Ave Maris Stella~Pray the Novena before Vespers~Solemn First Vespers in community~Vigil Mass
16|S|Pentecost Sunday (B)|CM: In Latin~The Sequence is sung~Plenary Indulgence: Veni Creator~Midday Hymn: Veni Sancte Spiritus~Compline: Regina Caeli (Salve Regina starts tomorrow)
17||The Blessed Virgin Mary, Mother of the Church|Compline till Advent: Salve Regina
18||Week 7 of Ordinary Time|
19||LC: The Holy Spirit|Votive 9 A-C, order A~For the general director's intentions
20||NA: Jesus Christ the Great High Priest|Votive 3, White
21||Week 7 of Ordinary Time|
22||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
23|S|The Most Holy Trinity (B)|CM: In Latin
24||Week 8 of Ordinary Time|
25|F|NA: For Giving Thanks to God|Intention: In Thanksgiving~The Canonical Approval of the Legion of Christ 1948~Midday Hymn: Benedicta Sit~MVN 49 B, Green
26||Saint Philip Neri, Priest|Begin the Novena to the Sacred Heart
27||NA: For the Church|Mass for Various Needs 1 B, Green
28||Week 8 of Ordinary Time|
29||NA: Saint Paul VI, Pope|Midday Hymn: Ave Maris Stella
30|S|The Most Holy Body and Blood of Christ (Corpus Christi) (B)|LC: Sequence~CM: The Sequence is sung~Plenary Indulgence~Midday Hymn: Adoro Devote~Tantum Ergo with Alleluia
31|F|The Visitation of the Blessed Virgin Mary|Intention: In Thanksgiving~CM: Solemn Mass~Midday Hymn: Ave Maris Stella~2019 Approval of Statutes & RC Federation~Legionary Consecration and Anthem E 369
`.trim(),

  '2027-06': `
1||Saint Justin, Martyr|
2||Week 9 of Ordinary Time|
3||Saint Charles Lwanga and Companions, Martyrs|Pray the Novena before Vespers~Solemn First Vespers in community~Litany of the Sacred Heart of Jesus
4|S|The Most Sacred Heart of Jesus (B)|Intention: For the increase, preservation and progress of LC and RC spirit~CM: In Latin~Legionary Consecration and Anthem E 369~Plenary Indulgence~World Day of Prayer for the Sanctification of Priests
5||The Immaculate Heart of the Blessed Virgin Mary|Midday Hymn: Ave Maris Stella~Community Rosary, Plenary Indulgence
6|S|Sunday 10 of Ordinary Time (B)|
7||LC: For the Pope|Mass for Various Needs 2, Green (Mass for †Legionaries permitted June 7-10)
8||Week 10 of Ordinary Time|
9||NA: For Reconciliation|Mass for Various Needs 16, Green
10||Week 10 of Ordinary Time|
11||Saint Barnabas, Apostle|
12|F|NA: For Giving Thanks to God|Midday Hymn: Benedicta Sit~Intention: In Thanksgiving~Canonical Establishment of the Legion of Christ 1948~Legionary Consecration and Anthem E 369~MVN 49 B, Green
13|S|Sunday 11 of Ordinary Time (B)|
14||LC: The Holy Spirit|Votive 9 A-C, order B~For the general director's intentions
15||Week 11 of Ordinary Time|
16||NA: For Those in Prison|Mass for Various Needs 44, Green
17||Week 11 of Ordinary Time|
18||LC: The Most Sacred Heart of Jesus|Votive 8 or Solemnity Orations~Intention: For LC and RC spirit
19||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
20|S|Sunday 12 of Ordinary Time (B)|Father's Day
21||Saint Aloysius Gonzaga, Religious|
22||LC: For Religious|Mass for Various Needs 13 A, Green
23||Week 12 of Ordinary Time|Vespers and Compline of Solemnity Eve~Vigil Mass
24|S|The Nativity of Saint John the Baptist|
25||LC: The Most Sacred Heart of Jesus|Votive 8 or Solemnity Orations~Intention: For LC and RC spirit
26||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
27|S|Sunday 13 of Ordinary Time (B)|
28||Saint Irenaeus, Bishop, Martyr and Doctor|Vespers and Compline of Solemnity Eve~Vigil Mass
29|S|Saints Peter and Paul, Apostles|Plenary Indulgence
30||Week 13 of Ordinary Time|
`.trim(),

  '2027-07': `
1||US NA: Saint Junípero Serra, Priest|Litany of the Sacred Heart of Jesus
2||LC: The Most Sacred Heart of Jesus|Votive 8 or Solemnity Orations~Intention: For the increase, preservation and progress of LC and RC spirit
3|F|Saint Thomas, Apostle|Midday Hymn: Ave Maris Stella
4|S|Sunday 14 of Ordinary Time (B)|
5||LC: For the Pope|Mass for Various Needs 2, Green
6||NA: Saint Maria Goretti, Virgin and Martyr|
7||Week 14 of Ordinary Time|
8||NA: For the Sick|Mass for Various Needs 45, Green
9||Week 14 of Ordinary Time|
10||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
11|S|Sunday 15 of Ordinary Time (B)|
12||LC: The Holy Spirit|Votive 9 A-C, order C~For the general director's intentions
13||Week 15 of Ordinary Time|
14||US: Saint Kateri Tekakwitha, Virgin|
15||Saint Bonaventure, Bishop and Doctor|
16||LC: Our Lady of Mount Carmel|Midday Hymn: Ave Maris Stella~Proper Readings
17||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
18|S|Sunday 16 of Ordinary Time (B)|
19||LC: For Priests|Mass for Various Needs 6, Green
20||Week 16 of Ordinary Time|
21||NA: For Persecuted Christians|Mass for Various Needs 19, Green
22|F|Saint Mary Magdalene, Apostle to the Apostles|
23||Week 16 of Ordinary Time|
24||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
25|S|Sunday 17 of Ordinary Time (B)|World Day of Prayer for Grandparents and the Elderly
26||Saints Joachim and Anne, Parents of the Blessed Virgin Mary|
27||Week 17 of Ordinary Time|
28||LC: For the Dead|III B 1-9, order 7~For deceased LC and RC members
29||Saints Martha, Mary and Lazarus|
30||Week 17 of Ordinary Time|
31||Saint Ignatius of Loyola, Priest|Midday Hymn: Ave Maris Stella
`.trim(),

  '2027-08': `
1|S|Sunday 18 of Ordinary Time (B)|
2||LC: For the Pope|Mass for Various Needs 2, Green~Portiuncula Plenary Indulgence
3||Week 18 of Ordinary Time|
4||Saint John Vianney, Priest|
5||Week 18 of Ordinary Time|Litany of the Sacred Heart of Jesus
6|F|The Transfiguration of the Lord (B)|Intention: For the increase, preservation and progress of LC and RC spirit~Rosary: Luminous Mysteries~Discretionary: Begin Novena of the Assumption
7||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
8|S|Sunday 19 of Ordinary Time (B)|
9||NA: Saint Teresa Benedicta of the Cross (Edith Stein), Virgin and Martyr|
10|F|Saint Lawrence, Deacon and Martyr|
11||Saint Clare, Virgin|
12||Week 19 of Ordinary Time|
13||LC: The Holy Spirit|Votive 9 A-C, order A~For the general director's intentions
14||Saint Maximilian Kolbe, Priest and Martyr|Midday Hymn: Ave Maris Stella~Pray the Novena before Vespers~Solemn First Vespers~Vigil Mass~Compline: Ave Regina Caelorum (H)
15|S|The Assumption of the Blessed Virgin Mary|CM: In Latin~Midday Hymn: Ave Regina Caelorum~Community Rosary, Plenary Indulgence~Compline: Ave Regina Caelorum (H)
16||LC: For Vocations to Religious Life|Mass for Various Needs 14, Green
17||Week 20 of Ordinary Time|
18||NA: For the Grace of a Happy Death|Mass for Various Needs 47, Green
19||Week 20 of Ordinary Time|
20||Saint Bernard, Abbot and Doctor of the Church|
21||Saint Pius X, Pope|Midday Hymn: Ave Maris Stella
22|S|Sunday 21 of Ordinary Time (B)|
23||Week 21 of Ordinary Time|
24|F|Saint Bartholomew, Apostle|
25||NA: For the Laity|Mass for Various Needs 10, Green
26||Week 21 of Ordinary Time|
27||Saint Monica|
28||Saint Augustine, Bishop and Doctor of the Church|Midday Hymn: Ave Maris Stella
29|S|Sunday 22 of Ordinary Time (B)|
30||LC: For the Dead|III B 1-9, order 8~For deceased LC and RC members
31||Week 22 of Ordinary Time|
`.trim(),

  '2027-09': `
1||LC: For the Pope|Mass for Various Needs 2, Green~World Day of Prayer for the Care of Creation
2||Week 22 of Ordinary Time|Litany of the Sacred Heart of Jesus
3||Saint Gregory the Great, Pope and Doctor|Intention: For the increase, preservation and progress of LC and RC spirit~CM: The Most Sacred Heart of Jesus
4||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
5|S|Sunday 23 of Ordinary Time (B)|
6||US NA: For the Sanctification of Human Labor|Mass for Various Needs 26 B, Green~Begin the Novena to Our Lady of Sorrows
7||Week 23 of Ordinary Time|
8|F|The Nativity of the Blessed Virgin Mary|Midday Hymn: Ave Maris Stella~Community Rosary, Plenary Indulgence
9||US: Saint Peter Claver, Priest|
10||Week 23 of Ordinary Time|
11||LC: The Holy Spirit|Midday Hymn: Ave Maris Stella~Votive 9 A-C, order B~For the general director's intentions
12|S|Sunday 24 of Ordinary Time (B)|
13||Saint John Chrysostom, Bishop and Doctor|
14|F|The Exaltation of the Holy Cross|Pray the Novena before Vespers~Solemn First Vespers in community
15|S|Our Lady of Sorrows (Solemnity in the Legion of Christ)|CM: In Latin~The Sequence is sung~Midday Hymn: Stabat Mater~Devotional Renewal of Vows (R)~Community Rosary, Sorrowful Mysteries, Plenary Indulgence~Legionary Consecration and Anthem E 369
16||Saints Cornelius, Pope, and Cyprian, Bishop, Martyrs|
17||Week 24 of Ordinary Time|
18||LC: For Vocations to Holy Orders|Midday Hymn: Ave Maris Stella~Mass for Various Needs 9, Green
19|S|Sunday 25 of Ordinary Time (B)|
20||Saints Andrew Kim Tae-gŏn, Priest, Paul Chŏng Ha-sang, and Companions, Martyrs|
21|F|Saint Matthew, Apostle and Evangelist|
22||Week 25 of Ordinary Time|
23||Saint Pius of Pietrelcina (Padre Pio), Priest|
24||LC: For the Dead|III B 1-9, order 9~For deceased LC and RC members
25||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
26|S|Sunday 26 of Ordinary Time (B)|World Day of Prayer for Migrants and Refugees
27||Saint Vincent de Paul, Priest|
28||Week 26 of Ordinary Time|
29|F|Saints Michael, Gabriel and Raphael, Archangels|Saint Michael is a Protector of the Legion of Christ~Midday Hymn: Tibi Christe
30||Saint Jerome, Priest and Doctor of the Church|Litany of the Sacred Heart of Jesus
`.trim(),

  '2027-10': `
1||Saint Thérèse of the Child Jesus, Virgin and Doctor|Intention: For the increase, preservation and progress of LC and RC spirit~CM: The Most Sacred Heart of Jesus
2||The Holy Guardian Angels|Midday Hymn: Ave Maris Stella
3|S|Sunday 27 of Ordinary Time (B)|
4||Saint Francis of Assisi|
5||US NA: Blessed Francis Xavier Seelos, Priest (or NA: Saint Maria Faustina Kowalska)|
6||US NA: Blessed Marie Rose Durocher, Virgin|
7||Our Lady of the Rosary|Midday Hymn: Ave Maris Stella
8||Week 27 of Ordinary Time|
9||NA: Saint John Henry Newman, Priest and Doctor|Midday Hymn: Ave Maris Stella
10|S|Sunday 28 of Ordinary Time (B)|
11||NA: Saint John XXIII, Pope|
12||Week 28 of Ordinary Time|
13||LC: For the Pope|Mass for Various Needs 2, Green
14||Week 28 of Ordinary Time|
15||Saint Teresa of Jesus, Virgin and Doctor|
16|F|LC: For Giving Thanks to God|Midday Hymn: Benedicta Sit~Intention: In Thanksgiving~Approval of the Constitutions of the Legion of Christ 2014~Legionary Consecration and Anthem E 369~MVN 49 B, Green
17|S|Sunday 29 of Ordinary Time (B) — World Mission Sunday|Plenary Indulgence
18|F|Saint Luke, Evangelist|
19||US: Saints John de Brébeuf and Isaac Jogues, Priests, and Companions, Martyrs|
20||LC: The Holy Spirit|Votive 9 A-C, order C~For the general director's intentions
21||Week 29 of Ordinary Time|
22||NA: Saint John Paul II, Pope|
23||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
24|S|Sunday 30 of Ordinary Time (B)|
25||LC: For Religious|Mass for Various Needs 13 A, Green
26||Week 30 of Ordinary Time|
27||LC: For the Dead|III B 1-9, order 1~For deceased LC and RC members
28|F|Saints Simon and Jude, Apostles|
29||Week 30 of Ordinary Time|
30||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
31|S|Sunday 31 of Ordinary Time (B)|Vespers and Compline of Solemnity Eve
`.trim(),

  '2027-11': `
1|S|All Saints|Plenary Indulgence (Cemetery visit Nov 1-8)
2||The Commemoration of All the Faithful Departed (All Souls' Day)|Plenary Indulgence for souls in Purgatory~Compline of Sunday II~(One Mass for †relatives and †benefactors within a week)
3||Week 31 of Ordinary Time|
4||Saint Charles Borromeo, Bishop|Litany of the Sacred Heart of Jesus
5||LC: The Most Sacred Heart of Jesus|Votive 8 or Solemnity Orations~Intention: For the increase, preservation and progress of LC and RC spirit
6||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
7|S|Sunday 32 of Ordinary Time (B)|
8||Week 32 of Ordinary Time|
9|F|The Dedication of the Lateran Basilica in Rome|
10||Saint Leo the Great, Pope and Doctor|
11||Saint Martin of Tours, Bishop|
12||Saint Josaphat, Bishop and Martyr|Begin the Novena to Christ the King
13||US: Saint Frances Xavier Cabrini, Virgin|Midday Hymn: Ave Maris Stella
14|S|Sunday 33 of Ordinary Time (B) — General Director Day|World Day of Prayer for the Poor
15||LC: For the Pope|Mass for Various Needs 2, Green
16||Week 33 of Ordinary Time|
17||Saint Elizabeth of Hungary, Religious|
18||US NA: Saint Rose Philippine Duchesne, Virgin|LC: Day of Prayer for Victims of Sexual Abuse
19||LC: For Priests|Mass for Various Needs 6, Green
20||LC: Saint José Sánchez del Río, Martyr|Midday Hymn: Ave Maris Stella~A Patron Saint of ECYD~Pray the Novena before Vespers~Solemn First Vespers in community
21|S|Our Lord Jesus Christ, King of the Universe (B)|CM: Optionally in Latin~Regnum Christi Day~Midday Hymn: Te Saeculorum Principem~Legionary Consecration and Anthem E 369~Plenary Indulgence
22||Saint Cecilia, Virgin and Martyr|
23||US NA: Blessed Miguel Agustín Pro, Priest and Martyr|
24||Saints Andrew Dung-Lac, Priest, and Companions, Martyrs|
25|F|US NA: Thanksgiving Day Mass|Proper Readings: Lectionary IV 943-947
26||LC: For the Dead|III B 1-9, order 2~For deceased LC and RC members
27||LC: Memorial of the BVM on Saturday|Midday Hymn: Ave Maris Stella
28|S|Sunday 1 of Advent (C)|Year of Grace 2028 begins~Compline till Christmas: Alma Redemptoris Mater
29||Weekday 1 of Advent|Discretionary: Begin the Novena of the Immaculate Conception
30|F|Saint Andrew, Apostle|
`.trim(),
};

export function parsePipeCalendar(raw: string): CalendarEntry[] {
  const entries: CalendarEntry[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split('|');
    const day = parseInt(parts[0], 10);
    if (isNaN(day) || day < 1 || day > 31) continue;
    const rankRaw = (parts[1] || '').trim().toUpperCase();
    const rank: DayRank = rankRaw === 'S' ? 'S' : rankRaw === 'F' ? 'F' : '';
    const title = (parts[2] || '').trim();
    const notesRaw = (parts[3] || '').trim();
    const notes = notesRaw ? notesRaw.split('~').map((n) => n.trim()).filter(Boolean) : [];
    entries.push({ day, rank, title, notes });
  }
  return entries.sort((a, b) => a.day - b.day);
}

export function serializePipeCalendar(entries: CalendarEntry[]): string {
  return [...entries]
    .sort((a, b) => a.day - b.day)
    .map((e) => `${e.day}|${e.rank}|${e.title}|${e.notes.join('~')}`)
    .join('\n');
}

export function buildDefaultCalendarDatabase(): CalendarDatabase {
  const db: CalendarDatabase = {};
  for (const [key, raw] of Object.entries(LITCAL_2027_RAW)) {
    db[key] = parsePipeCalendar(raw);
  }
  return db;
}
