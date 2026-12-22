// 中文;英文;西;葡;意;法;德;日|读音;韩|读音;俄|读音;阿|读音;印地|读音;分类
const W = `你好;Hello;Hola;Olá;Ciao;Bonjour;Hallo;こんにちは|konnichiwa;안녕하세요|annyeonghaseyo;Здравствуйте|zdravstvuyte;مرحبا|marhaban;नमस्ते|namaste;问候
谢谢;Thank you;Gracias;Obrigado;Grazie;Merci;Danke;ありがとう|arigatō;감사합니다|gamsahamnida;Спасибо|spasibo;شكرا|shukran;धन्यवाद|dhanyavād;问候
对不起;Sorry;Lo siento;Desculpe;Mi dispiace;Désolé;Es tut mir leid;ごめんなさい|gomen nasai;죄송합니다|joesonghamnida;Извините|izvinite;آسف|āsif;माफ़ कीजिए|māf kījiye;问候
是;Yes;Sí;Sim;Sì;Oui;Ja;はい|hai;네|ne;Да|da;نعم|naʿam;हाँ|hā̃;基础
不是;No;No;Não;No;Non;Nein;いいえ|iie;아니요|aniyo;Нет|net;لا|lā;नहीं|nahī̃;基础
再见;Goodbye;Adiós;Tchau;Arrivederci;Au revoir;Auf Wiedersehen;さようなら|sayōnara;안녕히 계세요|annyeonghi gyeseyo;До свидания|do svidaniya;مع السلامة|maʿa as-salāma;अलविदा|alvidā;问候
水;Water;Agua;Água;Acqua;Eau;Wasser;水|mizu;물|mul;Вода|voda;ماء|māʾ;पानी|pānī;饮食
我;I;Yo;Eu;Io;Je;Ich;私|watashi;저|jeo;Я|ya;أنا|anā;मैं|maĩ;基础
你;You;Tú;Você;Tu;Tu;Du;あなた|anata;당신|dangsin;Ты|ty;أنت|anta;तुम|tum;基础
多少钱？;How much is it?;¿Cuánto cuesta?;Quanto custa?;Quanto costa?;C’est combien ?;Was kostet das?;いくらですか|ikura desu ka;얼마예요?|eolmayeyo;Сколько стоит?|skolko stoit;بكم هذا؟|bikam hādhā;कितने का है?|kitne kā hai;购物
洗手间在哪？;Where is the toilet?;¿Dónde está el baño?;Onde fica o banheiro?;Dov’è il bagno?;Où sont les toilettes ?;Wo ist die Toilette?;トイレはどこですか|toire wa doko desu ka;화장실이 어디예요?|hwajangsiri eodiyeyo;Где туалет?|gde tualet;أين الحمام؟|ayna al-ḥammām;शौचालय कहाँ है?|shauchālay kahā̃ hai;出行
请帮帮我;Please help me;Ayúdame, por favor;Me ajude, por favor;Aiutami, per favore;Aidez-moi, s’il vous plaît;Helfen Sie mir bitte;助けてください|tasukete kudasai;도와주세요|dowajuseyo;Помогите, пожалуйста|pomogite, pozhaluysta;ساعدني من فضلك|sāʿidnī min faḍlik;कृपया मेरी मदद कीजिए|kṛpayā merī madad kījiye;基础
今天;Today;Hoy;Hoje;Oggi;Aujourd’hui;Heute;今日|kyō;오늘|oneul;Сегодня|segodnya;اليوم|al-yawm;आज|āj;时间
朋友;Friend;Amigo;Amigo;Amico;Ami;Freund;友達|tomodachi;친구|chingu;Друг|drug;صديق|ṣadīq;दोस्त|dost;基础
我不懂;I don’t understand;No entiendo;Não entendo;Non capisco;Je ne comprends pas;Ich verstehe nicht;分かりません|wakarimasen;모르겠어요|moreugesseoyo;Я не понимаю|ya ne ponimayu;لا أفهم|lā afham;मुझे समझ नहीं आया|mujhe samajh nahī̃ āyā;基础
很好吃;Delicious;Está delicioso;Está delicioso;È delizioso;C’est délicieux;Das ist lecker;おいしいです|oishii desu;맛있어요|masisseoyo;Очень вкусно|ochen vkusno;لذيذ|ladhīdh;बहुत स्वादिष्ट|bahut svādiṣṭ;饮食

早上好;Good morning;Buenos días;Bom dia;Buongiorno;Bonjour;Guten Morgen;おはようございます|ohayō gozaimasu;좋은 아침이에요|joeun achimieyo;Доброе утро|dobroye utro;صباح الخير|ṣabāḥ al-khayr;सुप्रभात|suprabhāt;问候
晚上好;Good evening;Buenas noches;Boa noite;Buonasera;Bonsoir;Guten Abend;こんばんは|konbanwa;좋은 저녁이에요|joeun jeonyeogieyo;Добрый вечер|dobryy vecher;مساء الخير|masāʾ al-khayr;शुभ संध्या|śubh sandhyā;问候
好久不见;Long time no see;Cuánto tiempo sin verte;Há quanto tempo;Quanto tempo non ti vedo;Ça fait longtemps;Lange nicht gesehen;お久しぶりです|ohisashiburi desu;오랜만이에요|oraenmanieyo;Давно не виделись|davno ne vidilis';مضى وقت طويل|maḍā waqt ṭawīl;बहुत दिनों के बाद|bahut dinō̃ ke bād;问候
你好吗？;How are you?;¿Cómo estás?;Como você está?;Come stai?;Comment ça va ?;Wie geht es dir?;お元気ですか|ogenki desu ka;잘 지내요?|jal jinaeyo;Как дела?|kak dela;كيف حالك؟|kayfa ḥāluka;आप कैसे हैं?|āp kaise haĩ;问候
我很好;I'm fine;Estoy bien;Estou bem;Sto bene;Ça va bien;Mir geht's gut;元気です|genki desu;네, 잘 지내요|ne, jal jinaeyo;У меня всё хорошо|u menya vsyo khorosho;أنا بخير|anā bi-khayr;मैं ठीक हूँ|maĩ ṭhīk hū̃;问候
很高兴认识你;Nice to meet you;Mucho gusto;Prazer em conhecer você;Piacere;Enchanté;Freut mich;はじめまして|hajimemashite;만나서 반가워요|mannaseo bangawoyo;Приятно познакомиться|priyatno poznakomit'sya;سعيد بلقائك|saʿīd bi-liqāʾika;आपसे मिलकर खुशी हुई|āpse milkar khuśī huī;问候
请坐;Please sit down;Siéntate, por favor;Sente-se, por favor;Si segga, per favore;Asseyez-vous, s'il vous plaît;Bitte setzen Sie sich;どうぞおかけください|dōzo okake kudasai;앉으세요|anjeuseyo;Садитесь, пожалуйста|sadites', pozhaluysta;تفضل بالجلوس|tafaḍḍal bi-l-julūs;कृपया बैठिए|kṛpayā baiṭhiye;问候
一路顺风;Have a nice trip;Buen viaje;Boa viagem;Buon viaggio;Bon voyage;Gute Reise;気をつけて|ki o tsukete;잘 가요|jal gayo;Счастливого пути|schastlivogo puti;رحلة سعيدة|riḥla saʿīda;शुभ यात्रा|śubh yātrā;问候

这个;This;Este;Este;Questo;Ce;Dies;これ|kore;이거|igeo;Это|eto;هذا|hādhā;यह|yah;基础
那个;That;Aquel;Aquele;Quello;Ça;Das;あれ|are;저거|jeogeo;То|to;ذلك|dhālika;वह|vah;基础
谁;Who;Quién;Quem;Chi;Qui;Wer;だれ|dare;누구|nugu;Кто|kto;مَن|man;कौन|kaun;基础
什么;What;Qué;O que;Cosa;Quoi;Was;何|nani;뭐|mwo;Что|chto;ماذا|mādhā;क्या|kyā;基础
哪里;Where;Dónde;Onde;Dove;Où;Wo;どこ|doko;어디|eodi;Где|gde;أين|ayna;कहाँ|kahā̃;基础
什么时候;When;Cuándo;Quando;Quando;Quand;Wann;いつ|itsu;언제|eonje;Когда|kogda;متى|matā;कब|kab;基础
为什么;Why;Por qué;Por que;Perché;Pourquoi;Warum;なぜ|naze;왜|wae;Почему|pochemu;لماذا|limādhā;क्यों|kyō̃;基础
怎么;How;Cómo;Como;Come;Comment;Wie;どう|dō;어떻게|eotteoke;Как|kak;كيف|kayfa;कैसे|kaise;基础

一;One;Uno;Um;Uno;Un;Eins;一|ichi;하나|hana;Один|odin;واحد|wāḥid;एक|ek;数字
二;Two;Dos;Dois;Due;Deux;Zwei;二|ni;둘|dul;Два|dva;اثنان|ithnān;दो|do;数字
三;Three;Tres;Três;Tre;Trois;Drei;三|san;셋|set;Три|tri;ثلاثة|thalātha;तीन|tīn;数字
十;Ten;Diez;Dez;Dieci;Dix;Zehn;十|jū;열|yeol;Десять|desyat';عشرة|ʿashara;दस|das;数字
一百;One hundred;Cien;Cem;Cento;Cent;Hundert;百|hyaku;백|baek;Сто|sto;مئة|miʾa;सौ|sau;数字
第一;First;Primero;Primeiro;Primo;Premier;Erste;第一|dai-ichi;첫째|choetjjae;Первый|pervyy;الأول|al-awwal;पहला|pahlā;数字
半;Half;Mitad;Metade;Metà;Moitié;Hälfte;半分|hanbun;반|ban;Половина|polovina;نصف|niṣf;आधा|ādhā;数字
几个;How many?;Cuántos;Quantos;Quanti;Combien;Wie viele;いくつ|ikutsu;몇 개|myeot gae;Сколько|skolko;كم|kam;कितने|kitne;数字

现在;Now;Ahora;Agora;Adesso;Maintenant;Jetzt;今|ima;지금|jigeum;Сейчас|seychan;الآن|al-ān;अभी|abhī;时间
昨天;Yesterday;Ayer;Ontem;Ieri;Hier;Gestern;昨日|kinō;어제|eoje;Вчера|vchera;أمس|ams;बीता कल|bītā kal;时间
明天;Tomorrow;Mañana;Amanhã;Domani;Demain;Morgen;明日|ashita;내일|naeil;Завтра|zavtra;غدًا|ghadan;कल|kal;时间
上周;Last week;La semana pasada;Semana passada;La settimana scorsa;La semaine dernière;Letzte Woche;先週|senshū;지난주|jinanju;На прошлой неделе|na proshloy nedele;الأسبوع الماضي|al-usbūʿ al-māḍī;पिछला सप्ताह|pichhlā saptāh;时间
下周;Next week;La próxima semana;Próxima semana;La prossima settimana;La semaine prochaine;Nächste Woche;来週|raishū;다음 주|daeum ju;На следующей неделе|na sleduyushchey nedele;الأسبوع القادم|al-usbūʿ al-qādim;अगला सप्ताह|aglā saptāh;时间
上午;Morning;La mañana;Manhã;Mattina;Le matin;Vormittag;午前|gozen;오전|ojeon;Утро|utro;الصباح|as-ṣabāḥ;सुबह|subah;时间
下午;Afternoon;La tarde;Tarde;Pomeriggio;L'après-midi;Nachmittag;午後|gogo;오후|ohu;День|den';العصر|al-ʿaṣr;दोपहर|dopahar;时间
晚上;Evening;La noche;Noite;Sera;Le soir;Abend;夜|yoru;저녁|jeonyeok;Вечер|vecher;المساء|al-masāʾ;शाम|śām;时间
周末;Weekend;El fin de semana;Fim de semana;Il fine settimana;Le week-end;Das Wochenende;週末|shūmatsu;주말|jumal;Выходные|vykhodnye;نهاية الأسبوع|nihāyat al-usbūʿ;सप्ताहांत|saptāhānt;时间
几点了？;What time is it?;¿Qué hora es?;Que horas são?;Che ore sono?;Quelle heure est-il ?;Wie spät ist es?;何時ですか|nanji desu ka;몇 시예요?|myeot siyeyo;Который час?|kotoryy chas;كم الساعة؟|kam as-sāʿa;कितने बजे हैं?|kitne baje haĩ;时间

飞机场;Airport;El aeropuerto;O aeroporto;L'aeroporto;L'aéroport;Der Flughafen;空港|kūkō;공항|gonghang;Аэропорт|aeroport;المطار|al-maṭār;हवाई अड्डा|havāī aḍḍā;出行
火车站;Train station;La estación de tren;A estação de trem;La stazione;La gare;Der Bahnhof;駅|eki;기차역|gichayeok;Вокзал|vokzal;محطة القطار|maḥaṭṭat al-qiṭār;रेलवे स्टेशन|relvē sṭēśan;出行
地铁站;Subway station;La estación de metro;A estação de metrô;La stazione della metro;La station de métro;Die U-Bahn-Station;地下鉄の駅|chikatetsu no eki;지하철역|jihacheollyeok;Метро|metro;محطة المترو|maḥaṭṭat al-mitrō;मेट्रो स्टेशन|meṭrō sṭēśan;出行
出租车;Taxi;El taxi;O táxi;Il taxi;Le taxi;Das Taxi;タクシー|takushī;택시|taeksi;Такси|taksi;سيارة أجرة|sayyārat ujra;टैक्सी|ṭaiksī;出行
公交车;Bus;El autobús;O ônibus;L'autobus;Le bus;Der Bus;バス|basu;버스|beoseu;Автобус|avtobus;الحافلة|al-ḥāfila;बस|bas;出行
门票;Ticket;La entrada;O ingresso;Il biglietto;Le billet;Die Fahrkarte;チケット|chiketto;표|pyo;Билет|bilet;التذكرة|at-tazkira;टिकट|ṭikaṭ;出行
地图;Map;El mapa;O mapa;La mappa;La carte;Die Karte;地図|chizu;지도|jido;Карта|karta;الخريطة|al-kharīṭa;नक्शा|nakśā;出行
往左转;Turn left;Gire a la izquierda;Vire à esquerda;Gira a sinistra;Tournez à gauche;Links abbiegen;左に曲がって|hidari ni magatte;왼쪽으로 도세요|oenjjogeuro doseyo;Поверните налево|povernite nalevo;انعطف يسارًا|inʿaṭaf yasāran;बाईं ओर मुड़ें|bāī̃ or muṛẽ;出行
往右转;Turn right;Gire a la derecha;Vire à direita;Gira a destra;Tournez à droite;Rechts abbiegen;右に曲がって|migi ni magatte;오른쪽으로 도세요|oreunjjogeuro doseyo;Поверните направо|povernite napravo;انعطف يمينًا|inʿaṭaf yamīnan;दाईं ओर मुड़ें|dāī̃ or muṛẽ;出行
直走;Go straight;Siga recto;Siga em frente;Vai dritto;Allez tout droit;Geradeaus;まっすぐ進んで|massugu susunde;직진하세요|jikjinhaeyo;Идите прямо|idite pryamo;امشِ مباشرةً|imshi mubāsharatan;सीधे जाएँ|sīdhe jāẽ;出行

酒店;Hotel;El hotel;O hotel;L'albergo;L'hôtel;Das Hotel;ホテル|hoteru;호텔|hotel;Отель|otel;الفندق|al-funduq;होटल|hoṭal;住宿
房间;Room;La habitación;O quarto;La camera;La chambre;Das Zimmer;部屋|heya;방|bang;Комната|komnata;الغرفة|al-ghurfa;कमरा|kamrā;住宿
预订;Reservation;La reserva;A reserva;La prenotazione;La réservation;Die Reservierung;予約|yoyaku;예약|yeyak;Бронирование|bronirovanie;الحجز|al-ḥajz;आरक्षण|ārakṣaṇ;住宿
入住;Check-in;El registro;O check-in;Il check-in;L'enregistrement;Der Check-in;チェックイン|chekkuin;체크인|chekeuin;Заезд|zayezd;تسجيل الوصول|tasjīl al-wuṣūl;चेक-इन|ček-in;住宿
退房;Check-out;La salida;O check-out;Il check-out;Le départ;Der Check-out;チェックアウト|chekkuauto;체크아웃|chekeuaut;Выезд|vyezd;تسجيل المغادرة|tasjīl al-mughādara;चेक-आउट|ček-āuṭ;住宿
钥匙;Key;La llave;A chave;La chiave;La clé;Der Schlüssel;鍵|kagi;열쇠|yeolsoe;Ключ|klyuch;المفتاح|al-miftāḥ;चाबी|cābī;住宿
无线网;Wi-Fi;El wifi;O Wi-Fi;Il Wi-Fi;Le Wi-Fi;Das WLAN;ワイファイ|waifai;와이파이|waipai;Wi-Fi|vay-fay;واي فاي|wāy fāy;वाई-फ़ाई|vāī-fāī;住宿
安静;Quiet;Tranquilo;Silencioso;Silenzioso;Calme;Ruhig;静か|shizuka;조용해요|joyonghaeyo;Тихо|tikho;هادئ|hādiʾ;शांत|śānt;住宿

菜单;Menu;El menú;O menu;Il menu;Le menu;Die Speisekarte;メニュー|menyū;메뉴|menyu;Меню|menyu;القائمة|al-qāʾima;मेन्यू|menyū;饮食
咖啡;Coffee;El café;O café;Il caffè;Le café;Der Kaffee;コーヒー|kōhī;커피|keopi;Кофе|kofe;القهوة|al-qahwa;कॉफ़ी|kāfī;饮食
茶;Tea;El té;O chá;Il tè;Le thé;Der Tee;お茶|ocha;차|cha;Чай|chay;الشاي|ash-shāy;चाय|chāy;饮食
面包;Bread;El pan;O pão;Il pane;Le pain;Das Brot;パン|pan;빵|ppang;Хлеб|khleb;الخبز|al-khubz;रोटी|roṭī;饮食
米饭;Rice;El arroz;O arroz;Il riso;Le riz;Der Reis;ご飯|gohan;밥|bap;Рис|ris;الأرز|al-arz;चावल|cāval;饮食
肉;Meat;La carne;A carne;La carne;La viande;Das Fleisch;肉|niku;고기|gogi;Мясо|myaso;اللحم|al-laḥm;मांस|mā̃s;饮食
蔬菜;Vegetables;Las verduras;Os legumes;Le verdure;Les légumes;Das Gemüse;野菜|yasai;채소|chaeso;Овощи|ovoshchi;الخضار|al-khuḍār;सब्ज़ी|sabzī;饮食
早餐;Breakfast;El desayuno;O café da manhã;La colazione;Le petit-déjeuner;Das Frühstück;朝ごはん|asa-gohan;아침|achim;Завтрак|zavtrak;الفطور|al-fuṭūr;नाश्ता|nāśtā;饮食
晚餐;Dinner;La cena;O jantar;La cena;Le dîner;Das Abendessen;夕ごはん|yū-gohan;저녁|jeonyeok;Ужин|uzhin;العشاء|al-ʿashāʾ;रात का खाना|rāt kā khānā;饮食
买单;The bill, please;La cuenta, por favor;A conta, por favor;Il conto, per favore;L'addition, s'il vous plaît;Die Rechnung, bitte;お会計をお願いします|okaikei o onegaishimasu;계산해 주세요|gyesanhae juseyo;Счёт, пожалуйста|schyot, pozhaluysta;الحساب من فضلك|al-ḥisāb min faḍlik;बिल दीजिए|bil dījiye;饮食

商店;Shop;La tienda;A loja;Il negozio;Le magasin;Das Geschäft;お店|omise;가게|gage;Магазин|magazin;المتجر|al-matjar;दुकान|dukān;购物
价格;Price;El precio;O preço;Il prezzo;Le prix;Der Preis;値段|nedan;가격|gagyeok;Цена|tsena;السعر|as-siʿr;कीमत|kīmat;购物
便宜;Cheap;Barato;Barato;Economico;Pas cher;Billig;安い|yasui;싸요|ssayo;Дёшево|dyoshevo;رخيص|rakhīṣ;सस्ता|sastā;购物
贵;Expensive;Caro;Caro;Costoso;Cher;Teuer;高い|takai;비싸요|bissayo;Дорого|dorogo;غالي|ghālī;महँगा|mahangā;购物
打折;Discount;El descuento;O desconto;Lo sconto;La réduction;Der Rabatt;割引|waribiki;할인|harin;Скидка|skidka;خصم|khaṣm;छूट|chhūṭ;购物
试穿;Try on;Probarse;Experimentar;Provare;Essayer;Anprobieren;試着|shichaku;입어 보기|ibeo bogi;Примерить|primerit';تجربة الملابس|tajribat al-malābis;पहनकर देखना|pahankar dekhnā;购物
尺码;Size;La talla;O tamanho;La taglia;La taille;Die Größe;サイズ|saizu;사이즈|saijeu;Размер|razmer;المقاس|al-maqās;आकार|ākār;购物
现金;Cash;En efectivo;Em dinheiro;In contanti;En espèces;Barzahlung;現金|genkin;현금|hyeongeum;Наличные|nalichnye;نقدًا|naqdan;नकद|nakad;购物
信用卡;Credit card;La tarjeta de crédito;O cartão de crédito;La carta di credito;La carte de crédit;Die Kreditkarte;クレジットカード|kurejitto kādo;신용카드|sinyongkadeu;Кредитная карта|kreditnaya karta;بطاقة ائتمان|biṭāqat iʾtimān;क्रेडिट कार्ड|krediṭ kārḍ;购物
收据;Receipt;El recibo;O recibo;La ricevuta;Le reçu;Die Quittung;領収書|ryōshūsho;영수증|yeongsujeung;Чек|chek;إيصال|īṣāl;रसीद|rasīd;购物

头;Head;La cabeza;A cabeça;La testa;La tête;Der Kopf;頭|atama;머리|meori;Голова|golova;الرأس|ar-raʾs;सिर|sir;身体
手;Hand;La mano;A mão;La mano;La main;Die Hand;手|te;손|son;Рука|ruka;اليد|al-yad;हाथ|hāth;身体
脚;Foot;El pie;O pé;Il piede;Le pied;Der Fuß;足|ashi;발|bal;Нога|noga;القدم|al-qadam;पैर|pair;身体
眼睛;Eye;El ojo;O olho;L'occhio;L'œil;Das Auge;目|me;눈|nun;Глаз|glaz;العين|al-ʿayn;आँख|ā̃kh;身体
疼;It hurts;Duele;Dói;Fa male;Ça fait mal;Es tut weh;痛い|itai;아파요|apayo;Болит|bolit;يؤلم|yūlim;दर्द है|dard hai;身体
发烧;Fever;La fiebre;A febre;La febbre;La fièvre;Das Fieber;熱|netsu;열|yeol;Температура|temperatura;حمى|ḥummā;बुखार|bukhār;身体
医生;Doctor;El médico;O médico;Il medico;Le médecin;Der Arzt;医者|isha;의사|uisa;Врач|vrach;الطبيب|at-ṭabīb;डॉक्टर|ḍākṭar;身体
药店;Pharmacy;La farmacia;A farmácia;La farmacia;La pharmacie;Die Apotheke;薬局|yakkyoku;약국|yagguk;Аптека|apteka;الصيدلية|as-ṣaydaliyya;फार्मेसी|phārmesī;身体

红色;Red;Rojo;Vermelho;Rosso;Rouge;Rot;赤|aka;빨간색|ppalgansaek;Красный|krasnyy;أحمر|aḥmar;लाल|lāl;颜色
蓝色;Blue;Azul;Azul;Blu;Bleu;Blau;青|ao;파란색|paransaek;Синий|siniy;أزرق|azraq;नीला|nīlā;颜色
绿色;Green;Verde;Verde;Verde;Vert;Grün;緑|midori;초록색|choroksaek;Зелёный|zelyonyy;أخضر|akhdar;हरा|harā;颜色
黑色;Black;Negro;Preto;Nero;Noir;Schwarz;黒|kuro;검은색|geomeunsaek;Чёрный|chyornyy;أسود|aswad;काला|kālā;颜色
白色;White;Blanco;Branco;Bianco;Blanc;Weiß;白|shiro;흰색|huinsaek;Белый|belyy;أبيض|abyad;सफ़ेद|safed;颜色
黄色;Yellow;Amarillo;Amarelo;Giallo;Jaune;Gelb;黄色|kiiro;노란색|noransaek;Жёлтый|zhyoltyy;أصفر|asfar;पीला|pīlā;颜色

天气;Weather;El tiempo;O tempo;Il tempo;Le temps;Das Wetter;天気|tenki;날씨|nalssi;Погода|pogoda;الطقس|aṭ-ṭaqs;मौसम|mausam;天气
晴天;Sunny;Soleado;Ensolarado;Soleggiato;Ensoleillé;Sonnig;晴れ|hare;맑음|malgum;Солнечно|solnechno;مشمس|mushmis;धूप|dhūp;天气
下雨;It's raining;Llueve;Está chovendo;Piove;Il pleut;Es regnet;雨が降っている|ame ga futte iru;비가 와요|biga wayo;Идёт дождь|idyot dozhd';تمطر|tumṭir;बारिश हो रही है|bāriś ho rahī hai;天气
下雪;It's snowing;Nieve;Está nevando;Nevica;Il neige;Es schneit;雪が降っている|yuki ga futte iru;눈이 와요|nuni wayo;Идёт снег|idyot sneg;تثلج|tathlij;बर्फ़ गिर रही है|barf gir rahī hai;天气
热;Hot;Calor;Quente;Caldo;Chaud;Heiß;暑い|atsui;더워요|deowoyo;Жарко|zharko;حار|ḥārr;गरम|garam;天气
冷;Cold;Frío;Frio;Freddo;Froid;Kalt;寒い|samui;추워요|chuwoyo;Холодно|kholodno;بارد|bārid;ठंडा|ṭhaṇḍā;天气

开心;Happy;Feliz;Feliz;Felice;Heureux;Glücklich;嬉しい|ureshii;기뻐요|gippeoyo;Счастливый|schastlivyy;سعيد|saʿīd;खुश|khuś;情感
难过;Sad;Triste;Triste;Triste;Triste;Traurig;悲しい|kanashii;슬퍼요|seulpeoyo;Грустный|grustnyy;حزين|ḥazīn;उदास|udās;情感
累;Tired;Cansado;Cansado;Stanco;Fatigué;Müde;疲れた|tsukareta;피곤해요|pigonhaeyo;Устал|ustal;متعب|mutʿab;थका हुआ|thakā huā;情感
忙;Busy;Ocupado;Ocupado;Occupato;Occupé;Beschäftigt;忙しい|isogashii;바빠요|bappayo;Занят|zanyat;مشغول|mashghūl;व्यस्त|vyast;情感
喜欢;Like;Me gusta;Eu gosto;Mi piace;J'aime;Ich mag;好き|suki;좋아요|joayo;Нравится|nravitsya;أحب|uḥibb;पसंद है|pasand hai;情感
讨厌;Dislike;No me gusta;Não gosto;Non mi piace;Je n'aime pas;Ich mag nicht;嫌い|kirai;싫어요|sireoyo;Не нравится|ne nravitsya;أكره|akrah;नापसंद है|nāpasand hai;情感
想要;I want;Quiero;Eu quero;Voglio;Je veux;Ich möchte;欲しい|hoshii;원해요|wonhaeyo;Хочу|khochu;أريد|urīd;चाहिए|cāhiye;情感
需要;I need;Necesito;Eu preciso;Ho bisogno;J'ai besoin;Ich brauche;必要です|hitsuyō desu;필요해요|piryo haeyo;Нужно|nuzhno;أحتاج|aḥtāj;ज़रूरत है|zarūrat hai;情感
`.split("\n").filter(Boolean).map(r=>r.split(";"));
