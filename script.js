// ==================== ЗАЩИТА ОТ XSS ====================
function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function (m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    }).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, function (c) {
        return c;
    });
}

// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
let isUserAuthenticated = false;
let authModalShown = false;
let authReady = false;
let filteredUsers = [];
let leaderboardData = [];
let currentLeaderboardSort = 'progress';
let currentLeaderboardLimit = 10;

// ==================== ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК ====================
(function () {
    const menuBtns = document.querySelectorAll('.menu-btn');
    menuBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            if (!tabId) return;
            const protectedTabs = ['learn', 'levels', 'progress', 'team', 'admin'];
            if (protectedTabs.includes(tabId) && !isUserAuthenticated) {
                showAuthModal();
                return;
            }
            if (tabId === 'profile' && !isUserAuthenticated) {
                showAuthModal();
                return;
            }
            document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
            btn.classList.add('active');
            const tabContent = document.getElementById(tabId);
            if (tabContent) tabContent.classList.add('active');
            localStorage.setItem('lastTab', tabId);

            if (tabId === 'admin' && isAdmin()) {
                loadAllUsers();
            }
            if (tabId === 'profile' && typeof applyProfileToForm === 'function') {
                applyProfileToForm();
            }
            if (tabId === 'leaderboard') {
                loadLeaderboard();
            }
        });
    });
    const lastTab = localStorage.getItem('lastTab');
    if (lastTab && document.getElementById(lastTab)) {
        const btn = document.querySelector(`.menu-btn[data-tab="${lastTab}"]`);
        if (btn) btn.click();
    }
})();

// ==================== ПРИВЕТСТВЕННОЕ ОКНО ====================
window.addEventListener('load', () => {
    const welcomeBtn = document.getElementById('welcomeBtn');
    if (welcomeBtn) {
        welcomeBtn.onclick = () => {
            const modal = document.getElementById('welcomeModal');
            if (modal) modal.style.display = 'none';
        };
    }
});

// ==================== ЗВУКИ ====================
let audioContext = null;
function initAudio() {
    if (!audioContext) {
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) { console.warn('Web Audio API не поддерживается'); return; }
    }
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
}
function playBeep(frequency, duration, type = 'sine', volume = 0.2) {
    try {
        initAudio();
        if (!audioContext) return;
        const now = audioContext.currentTime;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.frequency.value = frequency;
        oscillator.type = type;
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        oscillator.start();
        oscillator.stop(now + duration);
    } catch (e) { console.warn('Звук не поддерживается'); }
}
function playCorrectSound() { playBeep(880, 0.15, 'sine'); setTimeout(() => playBeep(1046.5, 0.2, 'sine'), 150); }
function playWrongSound() { playBeep(440, 0.3, 'sawtooth'); setTimeout(() => playBeep(349.23, 0.4, 'sawtooth'), 300); }
function playCertificateSound() { playBeep(523.25, 0.2, 'sine'); setTimeout(() => playBeep(659.25, 0.2, 'sine'), 200); setTimeout(() => playBeep(783.99, 0.3, 'sine'), 400); }

// ==================== ДАННЫЕ КЕЙСОВ (36 УРОВНЕЙ) ====================
const caseData = {
    phishing: {
        easy: {
            title: "Фишинг: Лёгкий",
            scenario: "Письмо от 'службы поддержки ВК' с просьбой перейти по ссылке и ввести пароль. Что делать?",
            options: ["Перейду и введу пароль", "Перейду, но не буду вводить", "Не буду переходить, проверю отправителя"],
            correct: 2,
            explanation: "Никогда не переходите по ссылкам из подозрительных писем. Мошенники создают поддельные страницы. Всегда заходите на сайт вручную через адресную строку.",
            wrongExplanations: { 0: "Переход по ссылке и ввод пароля — ваш аккаунт украдут. Мошенники получат логин и пароль.", 1: "Даже переход по ссылке опасен: можно попасть на фейковый сайт или подхватить вирус. Лучше не рисковать." }
        },
        medium: {
            title: "Фишинг: Средний",
            scenario: "Сообщение от 'друга' в Telegram: 'Проголосуй по ссылке'. Ваши действия?",
            options: ["Перейду и проголосую", "Позвоню другу и уточню", "Перейду, но ничего не введу"],
            correct: 1,
            explanation: "Аккаунт друга могли взломать. Всегда проверяйте через другой канал связи, прежде чем переходить по ссылкам.",
            wrongExplanations: { 0: "Если аккаунт друга взломан, переход по ссылке может привести к фишингу или заражению.", 2: "Даже без ввода данных переход по ссылке может быть опасен (например, автоматическая загрузка вредоносного ПО)." }
        },
        hard: {
            title: "Фишинг: Сложный",
            scenario: "SMS от 'Госуслуг' со ссылкой для отмены операции. Что делать?",
            options: ["Перейду по ссылке", "Игнорирую", "Открою официальный сайт вручную"],
            correct: 2,
            explanation: "Никогда не переходите по ссылкам из SMS. Мошенники подделывают номера отправителя. Зайдите на официальный сайт напрямую.",
            wrongExplanations: { 0: "Переход по ссылке из SMS — классический фишинг. Ссылка ведёт на подделку.", 1: "Игнорирование может быть безопасным, но лучший вариант — проверить ситуацию через официальный сайт самостоятельно." }
        }
    },
    bruteforce: {
        easy: {
            title: "Брутфорс: Лёгкий",
            scenario: "Какой пароль взломают быстрее всего?",
            options: ["password", "qwerty123", "Fj7#kL$9pQ"],
            correct: 1,
            explanation: "Простые пароли из словаря. 'qwerty123' — очень слабый, он есть в словарях. Хороший пароль должен быть длинным и содержать буквы в разном регистре, цифры и символы.",
            wrongExplanations: { 0: "'password' — очень слабый, но в данном случае 'qwerty123' ещё популярнее.", 2: "'Fj7#kL$9pQ' — сложный, его подбор займёт много времени." }
        },
        medium: {
            title: "Брутфорс: Средний",
            scenario: "Вы используете один пароль везде. Один сайт взломали. Что будет?",
            options: ["Ничего", "Взломают все аккаунты с этим паролем", "Достаточно сменить пароль на взломанном сайте"],
            correct: 1,
            explanation: "Используйте уникальные пароли. Если один сервис взломали, все ваши аккаунты под угрозой.",
            wrongExplanations: { 0: "Если ничего не делать, злоумышленники попробуют этот пароль на других сервисах.", 2: "Смена пароля только на взломанном сайте не защитит остальные аккаунты, где пароль тот же." }
        },
        hard: {
            title: "Брутфорс: Сложный",
            scenario: "Какой пароль самый устойчивый к перебору?",
            options: ["MyDogName123", "P@ssw0rd", "Хлеб-Трава-7_Гвоздь"],
            correct: 2,
            explanation: "Длинная парольная фраза из нескольких слов, разделённых символами, очень трудна для перебора.",
            wrongExplanations: { 0: "'MyDogName123' — содержит слова из словаря и цифры, подбирается быстрее длинной фразы.", 1: "'P@ssw0rd' — хоть и с заменой, но основа 'password' легко угадывается." }
        }
    },
    session: {
        easy: {
            title: "Перехват сессии: Лёгкий",
            scenario: "Что может случиться при использовании открытого Wi-Fi в кафе?",
            options: ["Ничего", "Перехват cookie и вход в аккаунт без пароля", "Увидят историю"],
            correct: 1,
            explanation: "Открытые Wi-Fi сети позволяют перехватывать сессионные данные. Используйте VPN или не заходите в важные аккаунты через общественный Wi-Fi.",
            wrongExplanations: { 0: "Ничего не случится — опасно: злоумышленник может перехватить ваш трафик.", 2: "Увидят историю — это малая часть проблемы, главное — кража сессии." }
        },
        medium: {
            title: "Перехват сессии: Средний",
            scenario: "Взломали Instagram без смены пароля. Как?",
            options: ["Подобрали пароль", "Кража cookie", "Угадали секретный вопрос"],
            correct: 1,
            explanation: "Кража сессии — частый случай. Всегда выходите из аккаунта на чужих устройствах и не используйте публичный Wi-Fi без VPN.",
            wrongExplanations: { 0: "Подбор пароля — маловероятен, так как пароль не менялся.", 2: "Секретный вопрос — редко используется, а cookie украсть проще." }
        },
        hard: {
            title: "Перехват сессии: Сложный",
            scenario: "Что из перечисленного НЕ поможет защититься от кражи сессии?",
            options: ["Регулярно очищать cookie браузера.", "Использовать двухфакторную аутентификацию.", "Ставить очень сложный пароль."],
            correct: 2,
            explanation: "Сложный пароль важен, но при перехвате сессии злоумышленник уже авторизован, пароль не нужен. А 2FA и очистка cookie помогут.",
            wrongExplanations: { 0: "Очистка cookie помогает, так как удаляет сохранённые сессии.", 1: "2FA защищает, даже если сессия украдена (нужен дополнительный код)." }
        }
    },
    vishing: {
        easy: {
            title: "Вишинг: Лёгкий",
            scenario: "Вам звонит 'сотрудник банка' и говорит, что с вашей карты пытаются списать деньги. Для отмены просит назвать код из SMS. Ваши действия?",
            options: ["Назову код", "Положу трубку и перезвоню в банк", "Скажу последние 4 цифры"],
            correct: 1,
            explanation: "Настоящий банк никогда не попросит код из SMS. Всегда перезванивайте сами по официальному номеру.",
            wrongExplanations: { 0: "Назвать код — значит отдать доступ мошенникам.", 2: "Даже последние 4 цифры могут помочь злоумышленникам." }
        },
        medium: {
            title: "Вишинг: Средний",
            scenario: "Звонит 'полицейский' и говорит, что ваш родственник попал в ДТП. Срочно нужны деньги. Что делать?",
            options: ["Срочно переведу деньги", "Перезвоню родственнику", "Скажу, что перезвоню позже"],
            correct: 1,
            explanation: "Мошенники давят на эмоции. Не поддавайтесь панике, свяжитесь с родственником напрямую.",
            wrongExplanations: { 0: "Перевод денег сразу — риск потерять средства, это классическая схема.", 2: "Отложить разговор — можно, но лучше сразу перезвонить родственнику." }
        },
        hard: {
            title: "Вишинг: Сложный",
            scenario: "Вам звонит 'сотрудник техподдержки Google' и просит назвать код восстановления из SMS. Что это за код?",
            options: ["Код двухфакторной аутентификации (нельзя говорить)", "Код для входа (тоже нельзя)", "Оба варианта верны — ни один нельзя говорить"],
            correct: 2,
            explanation: "Любой код из SMS — секретная информация. Сотрудники настоящей поддержки никогда не спрашивают коды.",
            wrongExplanations: { 0: "Даже если это 2FA код, его нельзя сообщать.", 1: "Даже если это код для входа, его тоже нельзя сообщать." }
        }
    },
    simswap: {
        easy: {
            title: "SIM-своппинг: Лёгкий",
            scenario: "Мошенник перевыпускает SIM-карту. Что он хочет получить?",
            options: ["Доступ к фото", "Звонить с вашего номера", "Получить SMS с кодами для входа в аккаунты (включая 2FA)"],
            correct: 2,
            explanation: "Подменив SIM-карту, злоумышленник перехватывает SMS, включая коды двухфакторной аутентификации.",
            wrongExplanations: { 0: "Доступ к фото — не главная цель, SIM даёт перехват SMS.", 1: "Звонить с вашего номера — возможно, но основная цель — коды подтверждения." }
        },
        medium: {
            title: "SIM-своппинг: Средний",
            scenario: "Вы заметили, что у вас пропала связь, а через час обнаружили взлом аккаунта. Как злоумышленники могли это сделать?",
            options: ["Украли SIM-карту физически", "Подменили SIM-карту через оператора, предоставив поддельные документы", "Взломали пароль по словарю"],
            correct: 1,
            explanation: "SIM-своппинг часто происходит через обман оператора. Защита: используйте аутентификатор вместо SMS для 2FA.",
            wrongExplanations: { 0: "Украсть SIM физически сложно, обычно подменяют через оператора.", 2: "Взлом пароля не объясняет пропажу связи." }
        },
        hard: {
            title: "SIM-своппинг: Сложный",
            scenario: "Что из перечисленного НЕ поможет защититься от SIM-своппинга?",
            options: ["Использовать аутентификатор вместо SMS", "Установить PIN-код на SIM-карту", "Использовать один и тот же пароль для всех сервисов"],
            correct: 2,
            explanation: "Один пароль везде – это уязвимость, но от SIM-своппинга он не защищает. Остальные меры помогают.",
            wrongExplanations: { 0: "Аутентификатор помогает, так как не зависит от SMS.", 1: "PIN-код на SIM усложняет злоумышленникам доступ к SIM." }
        }
    },
    qrphishing: {
        easy: {
            title: "QR-фишинг: Лёгкий",
            scenario: "Вы видите на улице наклейку с QR-кодом: 'Сканируй и получи скидку 50% в магазине'. Что вы сделаете?",
            options: ["Отсканирую", "Проверю, куда ведёт", "Никогда не сканирую незнакомые QR-коды"],
            correct: 2,
            explanation: "Не сканируйте незнакомые QR-коды – они могут вести на фишинговые сайты или скачать вредоносное ПО.",
            wrongExplanations: { 0: "Сканировать незнакомый QR-код опасно: может быть фишинг или вирус.", 1: "Проверка адреса перед сканированием — это правильно, но лучше не сканировать вовсе." }
        },
        medium: {
            title: "QR-фишинг: Средний",
            scenario: "Вам пришёл email от 'коллеги' с QR-кодом для входа в корпоративный аккаунт. Ваши действия?",
            options: ["Отсканирую", "Позвоню коллеге и уточню", "Отсканирую, но ничего не введу"],
            correct: 1,
            explanation: "Всегда проверяйте по другому каналу связи, прежде чем сканировать неожиданные QR-коды, даже от знакомых.",
            wrongExplanations: { 0: "Сканировать без проверки — риск, аккаунт коллеги мог быть взломан.", 2: "Даже без ввода данных QR-код может перенаправить на вредоносный сайт." }
        },
        hard: {
            title: "QR-фишинг: Сложный",
            scenario: "Вы отсканировали QR-код на парковке для оплаты. Открылся сайт, похожий на платёжный шлюз. Как отличить подделку?",
            options: ["Посмотреть на URL (должен быть точным, начинаться с https)", "Ввести данные", "Позвонить по номеру на сайте"],
            correct: 0,
            explanation: "Всегда проверяйте URL. Если он отличается на один символ – это фишинг. Используйте приложения для оплаты.",
            wrongExplanations: { 1: "Ввод данных на подозрительном сайте — риск.", 2: "Звонок по номеру с сайта может быть на мошенников." }
        }
    },
    deepfake: {
        easy: {
            title: "Дипфейки: Лёгкий",
            scenario: "Вам звонит 'начальник' по видео-связи и просит срочно перевести деньги на счёт. Что вы сделаете?",
            options: ["Переведу деньги", "Перезвоню по другому номеру", "Попрошу письменный запрос"],
            correct: 1,
            explanation: "Дипфейки могут имитировать голос и даже видео. Всегда перепроверяйте через другой канал связи.",
            wrongExplanations: { 0: "Перевести деньги — риск, так как голос и видео могут быть подделаны.", 2: "Письменный запрос тоже можно подделать, лучше перезвонить по известному номеру." }
        },
        medium: {
            title: "Дипфейки: Средний",
            scenario: "Как отличить дипфейк от реального видео?",
            options: ["Обратить внимание на неестественные моргания, артикуляцию, тени", "Неотличимы", "Попросить собеседника показать паспорт"],
            correct: 0,
            explanation: "Хотя дипфейки становятся лучше, часто есть артефакты. Но лучше всегда перепроверять через другой канал.",
            wrongExplanations: { 1: "Дипфейки не всегда неотличимы, есть признаки.", 2: "Показать паспорт — не гарантия, паспорт тоже может быть поддельным в видео." }
        },
        hard: {
            title: "Дипфейки: Сложный",
            scenario: "Что из перечисленного может помочь защититься от дипфейков в корпоративной среде?",
            options: ["Использовать кодовые слова для подтверждения личности", "Никогда не использовать видеозвонки", "Удалить все аккаунты в соцсетях"],
            correct: 0,
            explanation: "Установите личное кодовое слово с коллегами и родственниками для подтверждения в экстренных ситуациях.",
            wrongExplanations: { 1: "Не использовать видео — слишком радикально, но может помочь, однако кодовые слова эффективнее.", 2: "Удалить соцсети — не связано с дипфейками в рабочих звонках." }
        }
    },
    maliciousapps: {
        easy: {
            title: "Вредоносные приложения: Лёгкий",
            scenario: "Вы хотите скачать бесплатную игру. Какой источник самый безопасный?",
            options: ["Скачать с торрента", "Скачать с официального магазина приложений", "Скачать по ссылке из рекламы"],
            correct: 1,
            explanation: "Официальные магазины проверяют приложения на вредоносный код, хотя и не на 100%. Избегайте сторонних источников.",
            wrongExplanations: { 0: "Торренты — небезопасны, часто содержат вредоносное ПО.", 2: "Ссылки из рекламы ведут на сторонние сайты, где могут быть трояны." }
        },
        medium: {
            title: "Вредоносные приложения: Средний",
            scenario: "Приложение просит доступ к вашим контактам и SMS, хотя это просто калькулятор. Ваши действия?",
            options: ["Разрешить", "Отказать в доступе и удалить приложение", "Разрешить только один раз"],
            correct: 1,
            explanation: "Всегда проверяйте, какие разрешения запрашивает приложение. Если они не соответствуют функциям – удаляйте.",
            wrongExplanations: { 0: "Разрешить — дать доступ к личным данным.", 2: "Разрешить один раз — всё равно дать доступ, приложение может злоупотребить." }
        },
        hard: {
            title: "Вредоносные приложения: Сложный",
            scenario: "Что такое 'троян для банковских приложений'?",
            options: ["Крадёт данные банковских карт при вводе", "Блокирует телефон", "Рассылает спам"],
            correct: 0,
            explanation: "Банковские трояны имитируют окна ввода или перехватывают SMS, чтобы украсть деньги.",
            wrongExplanations: { 1: "Блокировка телефона — скорее ransomware, не банковский троян.", 2: "Рассылка спама — не основная функция банковского трояна." }
        }
    },
    spoofing: {
        easy: {
            title: "Спуфинг (подмена номера): Лёгкий",
            scenario: "Вам звонит номер, похожий на номер банка. В трубке просят подтвердить операцию. Что делать?",
            options: ["Скажу данные", "Положу трубку и перезвоню в банк по официальному номеру", "Ничего страшного"],
            correct: 1,
            explanation: "Подмена номера – это просто. Всегда перезванивайте сами по проверенному номеру.",
            wrongExplanations: { 0: "Сказать данные — отдать их мошенникам.", 2: "Ничего страшного — неверно, номер подделывается легко." }
        },
        medium: {
            title: "Спуфинг: Средний",
            scenario: "Как мошенники подменяют номер?",
            options: ["Взламывают телефон оператора", "Используют специальные сервисы VoIP", "Покупают номера, похожие на банковские"],
            correct: 1,
            explanation: "Сервисы IP-телефонии позволяют подставить любой номер. Никогда не доверяйте определителю номера.",
            wrongExplanations: { 0: "Взлом оператора — сложно и редко, обычно используют VoIP.", 2: "Покупка похожих номеров — не подмена, а просто другой номер." }
        },
        hard: {
            title: "Спуфинг: Сложный",
            scenario: "Вы получили SMS от 'вашего банка' с номера, который обычно приходят сообщения. В SMS ссылка. Как защититься?",
            options: ["Перейти по ссылке", "Не переходить по ссылке, зайти в приложение банка самостоятельно", "Отправить ответное SMS"],
            correct: 1,
            explanation: "Номер можно подделать даже для SMS. Всегда заходите в банк через приложение или официальный сайт вручную.",
            wrongExplanations: { 0: "Перейти по ссылке — риск фишинга.", 2: "Отправить ответное SMS — бесполезно, мошенники его проигнорируют." }
        }
    },
    extensionhijack: {
        easy: {
            title: "Кража сессии через расширения: Лёгкий",
            scenario: "Установили красивое расширение для браузера. Оно запрашивает доступ ко всем вашим данным на сайтах. Что делать?",
            options: ["Разрешить", "Отказаться и удалить расширение", "Разрешить только на время"],
            correct: 1,
            explanation: "Вредоносные расширения могут читать ваши cookie и пароли. Устанавливайте только проверенные расширения из официальных магазинов.",
            wrongExplanations: { 0: "Разрешить — дать доступ к чтению всех ваших данных на сайтах.", 2: "Разрешить на время — всё равно дать доступ, расширение может успеть украсть данные." }
        },
        medium: {
            title: "Кража сессии через расширения: Средний",
            scenario: "Расширение браузера под видом полезного (например, менеджер паролей) крадёт сессионные cookie. Что это значит?",
            options: ["Злоумышленники смогут войти в ваши аккаунты без пароля", "Злоумышленники увидят историю посещений", "Злоумышленники заблокируют браузер"],
            correct: 0,
            explanation: "Cookie содержат сессию – с ними можно зайти в аккаунт, даже не зная пароля.",
            wrongExplanations: { 1: "Увидят историю — менее серьёзно, но кража cookie даёт полный доступ.", 2: "Заблокируют браузер — не связано с кражей сессии." }
        },
        hard: {
            title: "Кража сессии через расширения: Сложный",
            scenario: "Как защититься от кражи сессии через расширения?",
            options: ["Устанавливать расширения только от доверенных разработчиков", "Использовать отдельный браузер для финансов", "Никогда не использовать расширения", "Все варианты верны"],
            correct: 3,
            explanation: "Лучшая защита – минимализм и проверка. Регулярно проверяйте список расширений.",
            wrongExplanations: { 0: "Только проверенные — хорошо, но не гарантия.", 1: "Отдельный браузер — тоже помогает.", 2: "Не использовать — надёжно, но не всегда удобно." }
        }
    },
    keyloggers: {
        easy: {
            title: "Кейлоггеры: Лёгкий",
            scenario: "Что такое кейлоггер?",
            options: ["Программа для записи нажатий клавиш", "Антивирус", "Браузер"],
            correct: 0,
            explanation: "Кейлоггеры записывают всё, что вы печатаете, включая пароли. Защита: антивирус и двухфакторная аутентификация.",
            wrongExplanations: { 1: "Антивирус — защищает от кейлоггеров, но сам кейлоггер — это вредоносное ПО.", 2: "Браузер — не является кейлоггером." }
        },
        medium: {
            title: "Кейлоггеры: Средний",
            scenario: "Как кейлоггер может попасть на компьютер?",
            options: ["Через заражённый файл", "Только если установить вручную", "Через обновление Windows"],
            correct: 0,
            explanation: "Кейлоггеры часто маскируются под полезное ПО. Не открывайте подозрительные файлы.",
            wrongExplanations: { 1: "Только вручную — нет, может быть скрыто в загрузках.", 2: "Через обновление Windows — крайне маловероятно." }
        },
        hard: {
            title: "Кейлоггеры: Сложный",
            scenario: "Что НЕ поможет против кейлоггера?",
            options: ["Антивирус", "Двухфакторная аутентификация", "Использование менеджера паролей с автозаполнением"],
            correct: 2,
            explanation: "Менеджер паролей не защищает, если кейлоггер записывает ввод с клавиатуры, но 2FA и антивирус помогают.",
            wrongExplanations: { 0: "Антивирус может обнаружить кейлоггер.", 1: "2FA защищает, даже если пароль украден." }
        }
    },
    cryptojacking: {
        easy: {
            title: "Криптоджекинг: Лёгкий",
            scenario: "Что такое криптоджекинг?",
            options: ["Скрытый майнинг на устройстве жертвы", "Кража криптовалюты", "Взлом кошелька"],
            correct: 0,
            explanation: "Криптоджекинг – скрытое использование ресурсов вашего компьютера для майнинга криптовалюты.",
            wrongExplanations: { 1: "Кража криптовалюты — это другое, криптоджекинг использует ваше железо.", 2: "Взлом кошелька — тоже не то." }
        },
        medium: {
            title: "Криптоджекинг: Средний",
            scenario: "Как заподозрить криптоджекинг?",
            options: ["Замедление работы, нагрев, высокая загрузка CPU", "Появление рекламы", "Пропажа файлов"],
            correct: 0,
            explanation: "Признаки – тормоза и нагрев. Используйте блокировщики скриптов и обновляйте браузер.",
            wrongExplanations: { 1: "Появление рекламы — признак adware, не обязательно криптоджекинга.", 2: "Пропажа файлов — скорее вирус-шифровальщик." }
        },
        hard: {
            title: "Криптоджекинг: Сложный",
            scenario: "Как защититься от криптоджекинга в браузере?",
            options: ["Установить блокировщик скриптов", "Обновлять браузер", "Не открывать подозрительные сайты", "Все варианты верны"],
            correct: 3,
            explanation: "Комплексная защита: блокировщик скриптов, обновления и осторожность.",
            wrongExplanations: { 0: "Только блокировщик — недостаточно.", 1: "Только обновления — недостаточно.", 2: "Только избегание сайтов — не всегда возможно." }
        }
    }
};

function getCase(methodId, difficulty) {
    if (caseData[methodId] && caseData[methodId][difficulty]) return caseData[methodId][difficulty];
    return { title: `${methodId} - ${difficulty}`, scenario: "Уровень в разработке", options: ["OK"], correct: 0, explanation: "Скоро появится.", wrongExplanations: {} };
}

// ==================== НАСТРОЙКИ УРОВНЕЙ ====================
const methods = [
    { id: 'phishing', name: 'Фишинг', icon: 'fa-envelope-open-text' },
    { id: 'bruteforce', name: 'Брутфорс', icon: 'fa-key' },
    { id: 'session', name: 'Перехват сессии', icon: 'fa-wifi' },
    { id: 'vishing', name: 'Вишинг', icon: 'fa-phone-alt' },
    { id: 'simswap', name: 'SIM-своппинг', icon: 'fa-sim-card' },
    { id: 'qrphishing', name: 'QR-фишинг', icon: 'fa-qrcode' },
    { id: 'deepfake', name: 'Дипфейки', icon: 'fa-video' },
    { id: 'maliciousapps', name: 'Вредоносные приложения', icon: 'fa-mobile-alt' },
    { id: 'spoofing', name: 'Спуфинг', icon: 'fa-phone-slash' },
    { id: 'extensionhijack', name: 'Кража сессии через расширения', icon: 'fa-puzzle-piece' },
    { id: 'keyloggers', name: 'Кейлоггеры', icon: 'fa-keyboard' },
    { id: 'cryptojacking', name: 'Криптоджекинг', icon: 'fa-coins' }
];
const difficulties = ['easy', 'medium', 'hard'];
const diffNames = { easy: 'Лёгкий', medium: 'Средний', hard: 'Сложный' };
const diffIcons = { easy: 'fa-seedling', medium: 'fa-chart-line', hard: 'fa-dragon' };

let progress = {};
methods.forEach(m => { progress[m.id] = { easy: false, medium: false, hard: false }; });

function loadProgress() {
    const saved = localStorage.getItem('gameProgress');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            const hasValidStructure = methods.every(m => parsed[m.id] && typeof parsed[m.id] === 'object');
            if (hasValidStructure) {
                Object.assign(progress, parsed);
                console.log('✅ Прогресс загружен из localStorage');
            } else {
                console.warn('⚠️ Неверная структура прогресса в localStorage, используем пустой прогресс');
                methods.forEach(m => { progress[m.id] = { easy: false, medium: false, hard: false }; });
            }
        } catch (e) { console.error(e); }
    }
    saveProgress();
}
function saveProgress() {
    const isValid = methods.every(m => progress[m.id] && typeof progress[m.id] === 'object');
    if (!isValid) {
        console.error('❌ Структура progress повреждена! Пересоздаём.');
        methods.forEach(m => { progress[m.id] = { easy: false, medium: false, hard: false }; });
    }
    localStorage.setItem('gameProgress', JSON.stringify(progress));
    console.log('[saveProgress] Сохраняем прогресс:', progress);

    if (window.auth && window.auth.currentUser) {
        const uid = window.auth.currentUser.uid;
        const userRef = window.doc(window.db, "users", uid);
        window.updateDoc(userRef, { progress: progress })
            .then(() => console.log('✅ Прогресс сохранён в Firestore'))
            .catch(err => console.error('❌ Ошибка сохранения прогресса в Firestore:', err));
    }
}

function showHintMessage(methodName) {
    if (document.querySelector('.hint-popup')) return;
    const hint = document.createElement('div');
    hint.className = 'hint-popup';
    hint.innerHTML = `<div class="hint-content"><span class="hint-close">&times;</span><p>🎉 <strong>${escapeHtml(methodName)}</strong> полностью пройден!</p><p>Можете повторить уровни.</p></div>`;
    document.body.appendChild(hint);
    const closeBtn = hint.querySelector('.hint-close');
    if (closeBtn) closeBtn.onclick = () => hint.remove();
    setTimeout(() => hint.remove(), 8000);
}

function isUnlocked(methodId, diff) {
    if (diff === 'easy') return true;
    if (diff === 'medium') return progress[methodId].easy === true;
    if (diff === 'hard') return progress[methodId].medium === true;
    return false;
}

function renderLevels() {
    const container = document.getElementById('levelsGrid');
    if (!container) return;
    container.innerHTML = '';
    for (let method of methods) {
        const group = document.createElement('div');
        group.className = 'method-group';
        group.innerHTML = `<h3><i class="fas ${method.icon}"></i> ${escapeHtml(method.name)}</h3><div class="level-buttons"></div>`;
        container.appendChild(group);
        const btnContainer = group.querySelector('.level-buttons');
        for (let diff of difficulties) {
            const unlocked = isUnlocked(method.id, diff);
            const completed = progress[method.id][diff];
            const btn = document.createElement('button');
            btn.className = 'level-btn';
            if (!unlocked) btn.classList.add('locked');
            if (completed) btn.classList.add('completed');
            btn.innerHTML = `<i class="fas ${diffIcons[diff]}"></i> ${diffNames[diff]}`;
            if (unlocked && !completed) {
                btn.addEventListener('click', () => openLevel(method.id, diff, false));
                btn.title = 'Начать испытание';
            } else if (completed) {
                btn.addEventListener('click', () => openLevel(method.id, diff, true));
                btn.title = 'Повторить уровень';
            } else {
                btn.disabled = true;
                btn.title = 'Заблокировано';
            }
            btnContainer.appendChild(btn);
        }
        const allCompleted = difficulties.every(diff => progress[method.id][diff] === true);
        if (allCompleted) {
            const hintKey = `hint_${method.id}`;
            if (!localStorage.getItem(hintKey)) {
                showHintMessage(method.name);
                localStorage.setItem(hintKey, 'true');
            }
        }
    }
    updateProgressDisplay();
}

let currentCase = null;

function openLevel(methodId, difficulty, isRetry) {
    const caseKey = getCase(methodId, difficulty);
    if (!caseKey) { alert('Ошибка загрузки задания.'); return; }
    currentCase = { methodId, difficulty, data: caseKey, isRetry, hintText: caseKey.explanation };
    const titleEl = document.getElementById('levelTitle');
    const scenarioEl = document.getElementById('levelScenario');
    if (titleEl) titleEl.innerText = caseKey.title;
    if (scenarioEl) scenarioEl.innerHTML = escapeHtml(caseKey.scenario);
    const optionsContainer = document.getElementById('levelOptions');
    if (optionsContainer) {
        optionsContainer.innerHTML = '';
        caseKey.options.forEach((opt, idx) => {
            const btn = document.createElement('button');
            btn.innerText = opt;
            btn.classList.add('option-btn');
            btn.addEventListener('click', () => checkAnswer(idx));
            optionsContainer.appendChild(btn);
        });
    }
    const feedbackDiv = document.getElementById('levelFeedback');
    if (feedbackDiv) {
        feedbackDiv.innerHTML = '';
        feedbackDiv.className = 'level-feedback';
    }
    const nextBtn = document.getElementById('levelNextBtn');
    if (nextBtn) nextBtn.style.display = 'none';
    const modal = document.getElementById('levelModal');
    if (modal) modal.style.display = 'flex';

    // Сброс подсказки при открытии
    const hintMessageDiv = document.getElementById('hintMessage');
    if (hintMessageDiv) hintMessageDiv.innerHTML = '';
    const buyBtn = document.getElementById('buyHintBtn');
    if (buyBtn) { buyBtn.disabled = false; buyBtn.style.opacity = '1'; }
}

function checkAnswer(selectedIndex) {
    const feedbackDiv = document.getElementById('levelFeedback');
    if (!feedbackDiv) return;
    const isCorrect = (selectedIndex === currentCase.data.correct);
    if (isCorrect) {
        feedbackDiv.innerHTML = `<strong>✅ Правильно!</strong><br>${escapeHtml(currentCase.data.explanation)}`;
        feedbackDiv.className = 'level-feedback correct';
        if (!currentCase.isRetry) {
            progress[currentCase.methodId][currentCase.difficulty] = true;

            // ★★★★★ Начисляем очки (score) ★★★★★
            let scoreEarned = 0;
            if (currentCase.difficulty === 'easy') scoreEarned = 10;
            else if (currentCase.difficulty === 'medium') scoreEarned = 20;
            else if (currentCase.difficulty === 'hard') scoreEarned = 30;

            if (window.userProfile) {
                window.userProfile.score = (window.userProfile.score || 0) + scoreEarned;
                localStorage.setItem('userProfile', JSON.stringify(window.userProfile));
                updateScoreDisplay();
                // Обновляем Firestore
                if (window.auth && window.auth.currentUser) {
                    const uid = window.auth.currentUser.uid;
                    const userRef = window.doc(window.db, "users", uid);
                    window.updateDoc(userRef, { score: window.userProfile.score }).catch(console.error);
                }
                showNotification(`+${scoreEarned} очков!`, 'success');
            }

            saveProgress();
            updateProgressDisplay();
            playCorrectSound();
        }
        const nextBtn = document.getElementById('levelNextBtn');
        if (nextBtn) nextBtn.style.display = 'block';
        document.querySelectorAll('.option-btn').forEach(btn => btn.disabled = true);
    } else {
        let wrongText = currentCase.data.wrongExplanations?.[selectedIndex] || "Этот вариант неверен. Подумайте о безопасности.";
        feedbackDiv.innerHTML = `<strong>❌ Неправильно.</strong><br>${escapeHtml(wrongText)}<br><br>Попробуйте ещё раз.`;
        feedbackDiv.className = 'level-feedback incorrect';
        playWrongSound();
    }
}

function updateProgressDisplay() {
    const totalLevels = methods.length * difficulties.length;
    let completedCount = 0;
    for (let method of methods) for (let diff of difficulties) if (progress[method.id][diff]) completedCount++;
    const percent = Math.round((completedCount / totalLevels) * 100);
    const fill = document.getElementById('overallProgressFill');
    if (fill) { fill.style.width = percent + '%'; fill.innerText = percent + '%'; }
    const statsSpan = document.getElementById('overallStats');
    if (statsSpan) statsSpan.innerText = `${completedCount} из ${totalLevels} уровней`;
    const container = document.getElementById('methodsStats');
    if (!container) return;
    container.innerHTML = '';
    for (let method of methods) {
        let completedMethod = 0;
        for (let diff of difficulties) if (progress[method.id][diff]) completedMethod++;
        const methodPercent = Math.round((completedMethod / difficulties.length) * 100);
        const card = document.createElement('div');
        card.className = 'method-stat-card';
        card.innerHTML = `<h4><i class="fas ${method.icon}"></i> ${escapeHtml(method.name)}</h4><div class="method-stat-bar"><div class="method-stat-fill" style="width: ${methodPercent}%;"></div></div><div class="method-stat-text">${completedMethod} / ${difficulties.length}</div>`;
        container.appendChild(card);
    }
    checkAndShowCertificateButton();
}

function resetProgress() {
    methods.forEach(m => { progress[m.id] = { easy: false, medium: false, hard: false }; });
    saveProgress();
    renderLevels();
    updateProgressDisplay();
    methods.forEach(m => localStorage.removeItem(`hint_${m.id}`));
    showNotification('Прогресс сброшен', 'success');
}
function closeResetModal() { const modal = document.getElementById('resetConfirmModal'); if (modal) modal.style.display = 'none'; }
function confirmReset() { resetProgress(); closeResetModal(); }

// ==================== ПРОФИЛЬ, МОНЕТЫ, РЕФЕРАЛКА, СТРИК, ОЧКИ ====================
window.userProfile = null;

function generateRandomUsername() {
    const randomNum = Math.floor(Math.random() * 9000) + 1000;
    return `User-${randomNum}`;
}

function generateReferralCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
    return code;
}

function getReferralLink() {
    if (!window.userProfile || !window.userProfile.referralCode) return '#';
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?ref=${window.userProfile.referralCode}`;
}

function updateStreakAndCoins() {
    if (!window.userProfile) return;
    const today = new Date().toISOString().slice(0, 10);
    if (window.userProfile.lastLoginDate === today) return;
    let newStreak = 1;
    if (window.userProfile.lastLoginDate) {
        const lastDate = new Date(window.userProfile.lastLoginDate);
        const nowDate = new Date(today);
        const diffDays = Math.floor((nowDate - lastDate) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) newStreak = window.userProfile.streakDays + 1;
        else newStreak = 1;
    }
    const baseCoins = 10;
    const streakBonus = (newStreak - 1) * 5;
    const earned = baseCoins + streakBonus;
    window.userProfile.coins += earned;
    window.userProfile.streakDays = newStreak;
    window.userProfile.lastLoginDate = today;
    localStorage.setItem('userProfile', JSON.stringify(window.userProfile));
    showNotification(`🔥 Серия: ${newStreak} дней! Вы получили ${earned} монет.`, 'success');
    if (window.currentUser && window.currentUserData) {
        const userRef = window.doc(window.db, "users", window.currentUser.uid);
        window.updateDoc(userRef, { coins: window.userProfile.coins, streak: { days: window.userProfile.streakDays, lastLoginDate: window.userProfile.lastLoginDate } }).catch(console.error);
    }
}

function loadProfile() {
    let saved = localStorage.getItem('userProfile');
    let profileData = null;
    if (saved) {
        try { profileData = JSON.parse(saved); } catch (e) { console.warn(e); }
    }
    if (!profileData || !profileData.referralCode) {
        profileData = {
            name: generateRandomUsername(),
            avatar: '🧑',
            theme: 'dark',
            bio: '',
            background: 'default',
            coins: 100,
            score: 0,
            referralCode: generateReferralCode(),
            referralUsed: [],
            lastLoginDate: '',
            streakDays: 1
        };
        localStorage.setItem('userProfile', JSON.stringify(profileData));
    } else {
        profileData = {
            name: profileData.name || generateRandomUsername(),
            avatar: profileData.avatar || '🧑',
            theme: profileData.theme || 'dark',
            bio: profileData.bio || '',
            background: profileData.background || 'default',
            coins: typeof profileData.coins === 'number' ? profileData.coins : 100,
            score: typeof profileData.score === 'number' ? profileData.score : 0,
            referralCode: profileData.referralCode || generateReferralCode(),
            referralUsed: Array.isArray(profileData.referralUsed) ? profileData.referralUsed : [],
            lastLoginDate: profileData.lastLoginDate || '',
            streakDays: typeof profileData.streakDays === 'number' ? profileData.streakDays : 1
        };
        localStorage.setItem('userProfile', JSON.stringify(profileData));
    }
    window.userProfile = profileData;
    updateStreakAndCoins();
    if (typeof originalProfile !== 'undefined') originalProfile = JSON.parse(JSON.stringify(window.userProfile));
    applyProfileToForm();
    applyTheme(window.userProfile.theme);
    if (typeof applyBackground === 'function') applyBackground(window.userProfile.background || 'default');
    setEditMode(false);
    updateCoinsDisplay();
    updateScoreDisplay();
    updateReferralCodeDisplay();
    updateStreakDisplay();
}

let editMode = false;
let originalProfile = null;

function applyProfileToForm() {
    if (!window.userProfile) return;

    const preview = document.getElementById('avatarPreview');
    if (preview) {
        if (window.userProfile.avatar && window.userProfile.avatar.startsWith('data:image')) {
            preview.innerHTML = '';
            const img = document.createElement('img');
            img.src = window.userProfile.avatar;
            img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%';
            preview.appendChild(img);
        } else {
            preview.innerHTML = escapeHtml(window.userProfile.avatar || '🧑');
        }
    }

    const nameInput = document.getElementById('profileName');
    if (nameInput) nameInput.value = window.userProfile.name;

    const emailInput = document.getElementById('profileEmail');
    if (emailInput) {
        let email = window.currentUser?.email;
        if (!email && window.userProfile?.email) email = window.userProfile.email;
        if (!email && window.auth?.currentUser) email = window.auth.currentUser.email;
        emailInput.value = email || 'не указан';
        console.log('[applyProfileToForm] Email установлен:', emailInput.value);
    }

    const bioInput = document.getElementById('profileBio');
    if (bioInput) bioInput.value = window.userProfile.bio || '';

    const bgInput = document.getElementById('profileBg');
    if (bgInput) bgInput.value = window.userProfile.background || 'default';
    document.querySelectorAll('.bg-option').forEach(btn => {
        if (btn.getAttribute('data-bg') === (window.userProfile.background || 'default')) btn.classList.add('active');
        else btn.classList.remove('active');
    });
}

function setEditMode(enabled) {
    editMode = enabled;
    const nameInput = document.getElementById('profileName');
    const bioInput = document.getElementById('profileBio');
    if (nameInput) nameInput.disabled = !enabled;
    if (bioInput) bioInput.disabled = !enabled;
    document.querySelectorAll('.bg-option').forEach(btn => { if (btn) btn.disabled = !enabled; });
    document.querySelectorAll('#avatarOptions span').forEach(span => span.style.pointerEvents = enabled ? 'auto' : 'none');
    const uploadBtn = document.getElementById('avatarUploadLabel');
    if (uploadBtn) uploadBtn.style.display = enabled ? 'flex' : 'none';

    if (window.auth && window.auth.currentUser && window.auth.currentUser.isAnonymous) {
        if (nameInput) {
            nameInput.disabled = true;
            nameInput.style.opacity = '0.6';
            nameInput.title = 'Гости не могут менять имя';
        }
    } else {
        if (nameInput) nameInput.style.opacity = '1';
    }

    const editBtn = document.getElementById('editProfileBtn');
    const saveBtn = document.getElementById('saveProfileBtn');
    const cancelBtn = document.getElementById('cancelProfileBtn');
    if (editBtn) editBtn.style.display = enabled ? 'none' : 'block';
    if (saveBtn) saveBtn.style.display = enabled ? 'block' : 'none';
    if (cancelBtn) cancelBtn.style.display = enabled ? 'block' : 'none';
}

function startEdit() { originalProfile = JSON.parse(JSON.stringify(window.userProfile)); setEditMode(true); }
function cancelEdit() { window.userProfile = JSON.parse(JSON.stringify(originalProfile)); applyProfileToForm(); setEditMode(false); showNotification('Изменения отменены', 'info'); }

async function saveProfile() {
    const nameInput = document.getElementById('profileName');
    const bioInput = document.getElementById('profileBio');
    const bgInput = document.getElementById('profileBg');

    if (!(window.auth && window.auth.currentUser && window.auth.currentUser.isAnonymous)) {
        if (nameInput) window.userProfile.name = nameInput.value.trim() || generateRandomUsername();
    }
    if (bioInput) window.userProfile.bio = bioInput.value;
    if (bgInput) window.userProfile.background = bgInput.value;

    localStorage.setItem('userProfile', JSON.stringify(window.userProfile));
    applyTheme(window.userProfile.theme);
    if (typeof updateThemeButton === 'function') updateThemeButton(); // ← добавить
    if (typeof applyBackground === 'function') applyBackground(window.userProfile.background);
    toggleAdminTab();
    setEditMode(false);
    showNotification('Профиль сохранён', 'success');
    updateCoinsDisplay();
    updateScoreDisplay();
    updateReferralCodeDisplay();
    updateStreakDisplay();

    if (window.auth && window.auth.currentUser) {
        const uid = window.auth.currentUser.uid;
        const userRef = window.doc(window.db, "users", uid);
        const updateData = {
            displayName: window.userProfile.name,
            bio: window.userProfile.bio,
            background: window.userProfile.background,
            avatar: window.userProfile.avatar
        };
        if (window.auth.currentUser.isAnonymous) {
            delete updateData.displayName;
        }
        try {
            await window.updateDoc(userRef, updateData);
            console.log('✅ Firestore обновлён');
            if (window.currentUserData) {
                window.currentUserData.displayName = window.userProfile.name;
                window.currentUserData.avatar = window.userProfile.avatar;
                window.currentUserData.bio = window.userProfile.bio;
                window.currentUserData.background = window.userProfile.background;
            }
            if (isAdmin() && allUsers.length) {
                const userIndex = allUsers.findIndex(u => u.uid === uid);
                if (userIndex !== -1) {
                    allUsers[userIndex].displayName = window.userProfile.name;
                    allUsers[userIndex].avatar = window.userProfile.avatar;
                    allUsers[userIndex].bio = window.userProfile.bio;
                    allUsers[userIndex].background = window.userProfile.background;
                }
            }
        } catch (error) {
            console.error('❌ Ошибка обновления Firestore:', error);
            showNotification('Ошибка сохранения: ' + error.message, 'error');
        }
    } else {
        console.warn('⚠️ Пользователь не авторизован');
        showNotification('Ошибка: вы не авторизованы', 'error');
    }
}
function applyTheme(theme) {
    if (theme === 'light') { document.body.classList.add('light-theme'); document.body.classList.remove('dark-theme'); }
    else { document.body.classList.add('dark-theme'); document.body.classList.remove('light-theme'); }
    if (window.bgCanvases) {
        if (window.bgCanvases.particles && window.bgCanvases.particles.style.display === 'block') {
            window.bgCanvases.particles.stop();
            const newParticles = createParticleCanvas();
            document.body.replaceChild(newParticles, window.bgCanvases.particles);
            window.bgCanvases.particles = newParticles;
            window.bgCanvases.particles.start();
        }
        if (window.bgCanvases.waves && window.bgCanvases.waves.style.display === 'block') {
            window.bgCanvases.waves.stop();
            const newWaves = createWaveCanvas();
            document.body.replaceChild(newWaves, window.bgCanvases.waves);
            window.bgCanvases.waves = newWaves;
            window.bgCanvases.waves.start();
        }
    }
}
function initAvatarSelector() {
    document.querySelectorAll('#avatarOptions span').forEach(span => {
        span.addEventListener('click', () => {
            if (!editMode) return;
            window.userProfile.avatar = span.getAttribute('data-avatar');
            const preview = document.getElementById('avatarPreview');
            if (preview) preview.innerHTML = escapeHtml(window.userProfile.avatar);
        });
    });
}
function initAvatarUpload() {
    const uploadInput = document.getElementById('avatarUpload');
    if (!uploadInput) return;
    uploadInput.addEventListener('change', function (e) {
        if (!editMode) return;
        const file = e.target.files[0];
        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = function (event) {
                const preview = document.getElementById('avatarPreview');
                if (preview) {
                    preview.innerHTML = '';
                    const img = document.createElement('img');
                    img.src = event.target.result;
                    img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%';
                    preview.appendChild(img);
                }
                window.userProfile.avatar = event.target.result;
            };
            reader.readAsDataURL(file);
        } else { showNotification('Выберите изображение', 'error'); }
    });
}
function initBgButtons() {
    document.querySelectorAll('.bg-option').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!editMode) return;
            const bg = btn.getAttribute('data-bg');
            const bgInput = document.getElementById('profileBg');
            if (bgInput) bgInput.value = bg;
            document.querySelectorAll('.bg-option').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            if (typeof applyBackground === 'function') applyBackground(bg);
        });
    });
}

function updateCoinsDisplay() {
    const coinsSpan = document.getElementById('coinsCount');
    if (coinsSpan) coinsSpan.innerText = window.userProfile ? window.userProfile.coins : 0;
}
function updateScoreDisplay() {
    const scoreSpan = document.getElementById('scoreCount');
    if (scoreSpan) scoreSpan.innerText = window.userProfile ? window.userProfile.score : 0;
    updateRankDisplay(); // ← добавить
}
function updateReferralCodeDisplay() {
    const codeSpan = document.getElementById('referralCodeDisplay');
    if (codeSpan) codeSpan.innerText = window.userProfile ? window.userProfile.referralCode : '??????';
    const linkSpan = document.getElementById('referralLinkDisplay');
    if (linkSpan) linkSpan.innerText = getReferralLink();
}
function updateStreakDisplay() {
    const streakSpan = document.getElementById('streakDays');
    if (streakSpan) streakSpan.innerText = window.userProfile ? window.userProfile.streakDays : 1;
}
function copyReferralCode() {
    if (!window.userProfile) return;
    navigator.clipboard.writeText(window.userProfile.referralCode).then(() => showNotification('Код скопирован', 'success')).catch(() => showNotification('Не удалось скопировать', 'error'));
}
function copyReferralLink() {
    const link = getReferralLink();
    if (link === '#') return;
    navigator.clipboard.writeText(link)
        .then(() => showNotification('Реферальная ссылка скопирована! Поделитесь с друзьями.', 'success'))
        .catch(() => showNotification('Не удалось скопировать', 'error'));
}
function activateReferralCode() {
    if (!window.userProfile) return;
    const inputField = document.getElementById('referralCodeInput');
    if (!inputField) return;
    const code = inputField.value.trim().toUpperCase();
    if (!code) { showNotification('Введите код', 'warning'); return; }
    if (code === window.userProfile.referralCode) { showNotification('Нельзя активировать свой код', 'error'); return; }
    if (window.userProfile.referralUsed.includes(code)) { showNotification('Вы уже использовали этот код', 'warning'); return; }
    window.userProfile.coins += 50;
    window.userProfile.referralUsed.push(code);
    localStorage.setItem('userProfile', JSON.stringify(window.userProfile));
    updateCoinsDisplay();
    showNotification(`Код активирован! Вы получили 50 монет.`, 'success');
    inputField.value = '';
    if (window.currentUser && window.currentUserData) {
        const userRef = window.doc(window.db, "users", window.currentUser.uid);
        window.updateDoc(userRef, { coins: window.userProfile.coins, referralUsed: window.userProfile.referralUsed }).catch(console.error);
    }
}

// ==================== СИСТЕМА РАНГОВ И ЗВАНИЙ ====================
const ranks = [
    { min: 0, name: 'Новичок', icon: '🟢', color: '#9ca3af' },
    { min: 100, name: 'Любопытный', icon: '🔵', color: '#3b82f6' },
    { min: 300, name: 'Бдительный', icon: '🟡', color: '#eab308' },
    { min: 600, name: 'Страж', icon: '🛡️', color: '#2ecc71' },
    { min: 1000, name: 'Эксперт', icon: '⭐', color: '#f39c12' },
    { min: 1500, name: 'Мастер', icon: '🔥', color: '#ef4444' },
    { min: 2500, name: 'Легенда', icon: '👑', color: '#a78bfa' }
];

function getUserRank(score) {
    for (let i = ranks.length - 1; i >= 0; i--) {
        if (score >= ranks[i].min) return ranks[i];
    }
    return ranks[0];
}

function getNextRank(score) {
    for (let rank of ranks) {
        if (score < rank.min) return rank;
    }
    return null;
}

function updateRankDisplay() {
    if (!window.userProfile) return;
    const score = window.userProfile.score || 0;
    const currentRank = getUserRank(score);
    const nextRank = getNextRank(score);
    
    const rankElement = document.getElementById('userRankDisplay');
    const progressElement = document.getElementById('rankProgressFill');
    const nextRankElement = document.getElementById('nextRankDisplay');
    
    if (rankElement) {
        rankElement.innerHTML = `${currentRank.icon} ${currentRank.name}`;
        rankElement.style.color = currentRank.color;
    }
    
    if (progressElement && nextRank) {
        const currentMin = currentRank.min;
        const nextMin = nextRank.min;
        const progress = ((score - currentMin) / (nextMin - currentMin)) * 100;
        progressElement.style.width = Math.min(progress, 100) + '%';
        progressElement.textContent = `${score}/${nextMin}`;
    } else if (progressElement) {
        progressElement.style.width = '100%';
        progressElement.textContent = `${score} (макс.)`;
    }
    
    if (nextRankElement && nextRank) {
        nextRankElement.innerHTML = `До ${nextRank.icon} ${nextRank.name}: ${nextRank.min - score} очков`;
    } else if (nextRankElement) {
        nextRankElement.innerHTML = '🎉 Максимальный ранг!';
    }
}

// ==================== ГРАМОТА ====================
function checkAndShowCertificateButton() {
    const totalLevels = methods.length * difficulties.length;
    let completedCount = 0;
    for (let method of methods) for (let diff of difficulties) if (progress[method.id][diff]) completedCount++;
    const isComplete = (completedCount === totalLevels);
    const certSec = document.getElementById('certificateSection');
    const certSecLevels = document.getElementById('certificateSectionLevels');
    if (certSec) certSec.style.display = isComplete ? 'block' : 'none';
    if (certSecLevels) certSecLevels.style.display = isComplete ? 'block' : 'none';
}
function generateCertificate() {
    if (!window.userProfile) return;
    const userName = escapeHtml(window.userProfile.name || 'Игрок');
    const date = new Date().toLocaleDateString('ru-RU');
    const previewDiv = document.getElementById('certificatePreview');
    if (!previewDiv) return;
    previewDiv.innerHTML = `<div style="text-align: center;"><h2>🎓 CyberGuard</h2><p>Сертификат об успешном прохождении</p><div class="cert-name">${userName}</div><p>Завершил(а) все 36 уровней игры<br>«Как мошенники воруют аккаунты»</p><p>12 видов мошенничества:<br>фишинг, брутфорс, перехват сессии, вишинг,<br>SIM-своппинг, QR-фишинг, дипфейки,<br>вредоносные приложения, спуфинг,<br>кража сессии через расширения,<br>кейлоггеры, криптоджекинг.</p><p class="cert-date">Дата: ${date}</p><div>🔒🛡️</div></div>`;
    const modal = document.getElementById('certificateModal');
    if (modal) modal.style.display = 'flex';
    playCertificateSound();
}
function downloadCertificate() {
    const element = document.getElementById('certificatePreview');
    if (!element) return;
    html2canvas(element, { scale: 2, backgroundColor: '#fff' }).then(canvas => {
        const link = document.createElement('a');
        link.download = `CyberGuard_${window.userProfile.name.replace(/[^a-z0-9]/gi, '_')}_certificate.png`;
        link.href = canvas.toDataURL();
        link.click();
    }).catch(err => { console.error(err); alert('Ошибка генерации изображения'); });
}

// ==================== ФОНОВЫЕ ЭФФЕКТЫ ====================
function createParticleCanvas() {
    const canvas = document.createElement('canvas');
    canvas.className = 'bg-canvas';
    canvas.id = 'particlesCanvas';
    let ctx = canvas.getContext('2d');
    let particles = [], animationId = null;
    function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; initParticles(); }
    function getParticleColor() {
        const isLight = document.body.classList.contains('light-theme');
        if (isLight) return `rgba(0,100,0,${Math.random() * 0.6 + 0.4})`;
        else return `rgba(46,204,113,${Math.random() * 0.3 + 0.1})`;
    }
    function initParticles() {
        particles = [];
        const count = Math.floor(canvas.width * canvas.height / 8000);
        for (let i = 0; i < count; i++) particles.push({
            x: Math.random() * canvas.width, y: Math.random() * canvas.height,
            radius: Math.random() * 3 + 1, speedX: (Math.random() - 0.5) * 0.5, speedY: (Math.random() - 0.5) * 0.5,
            color: getParticleColor()
        });
    }
    function draw() {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let p of particles) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.fill();
            p.x += p.speedX; p.y += p.speedY;
            if (p.x < 0) p.x = canvas.width; if (p.x > canvas.width) p.x = 0;
            if (p.y < 0) p.y = canvas.height; if (p.y > canvas.height) p.y = 0;
        }
        animationId = requestAnimationFrame(draw);
    }
    function start() { if (animationId) cancelAnimationFrame(animationId); resize(); window.addEventListener('resize', resize); draw(); }
    function stop() { if (animationId) cancelAnimationFrame(animationId); window.removeEventListener('resize', resize); }
    canvas.start = start; canvas.stop = stop;
    return canvas;
}
function createWaveCanvas() {
    const canvas = document.createElement('canvas');
    canvas.className = 'bg-canvas';
    canvas.id = 'waveCanvas';
    let ctx = canvas.getContext('2d');
    let animationId = null, time = 0;
    function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
    function getWaveColors() {
        const isLight = document.body.classList.contains('light-theme');
        if (isLight) return { primary: 'rgba(0,120,0,0.8)', secondary: 'rgba(0,120,0,0.5)' };
        else return { primary: 'rgba(46,204,113,0.3)', secondary: 'rgba(46,204,113,0.2)' };
    }
    function draw() {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const w = canvas.width, h = canvas.height, amplitude = 30, period = 0.005;
        time += 0.02;
        const colors = getWaveColors();
        ctx.beginPath();
        for (let x = 0; x <= w; x += 10) {
            const y = h / 2 + amplitude * Math.sin(x * period + time);
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = colors.primary;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        for (let x = 0; x <= w; x += 10) {
            const y = h / 2 + 20 + amplitude * 0.6 * Math.sin(x * period * 1.5 - time);
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = colors.secondary;
        ctx.stroke();
        animationId = requestAnimationFrame(draw);
    }
    function start() { if (animationId) cancelAnimationFrame(animationId); resize(); window.addEventListener('resize', resize); draw(); }
    function stop() { if (animationId) cancelAnimationFrame(animationId); window.removeEventListener('resize', resize); }
    canvas.start = start; canvas.stop = stop;
    return canvas;
}
function initBackgroundEffects() {
    const canvases = { particles: createParticleCanvas(), waves: createWaveCanvas() };
    for (let key in canvases) { canvases[key].style.display = 'none'; document.body.appendChild(canvases[key]); }
    return canvases;
}
function applyBackground(bgType) {
    if (!window.bgCanvases) return;
    for (let key in window.bgCanvases) { window.bgCanvases[key].stop(); window.bgCanvases[key].style.display = 'none'; }
    if (bgType === 'particles') { window.bgCanvases.particles.style.display = 'block'; window.bgCanvases.particles.start(); }
    else if (bgType === 'waves') { window.bgCanvases.waves.style.display = 'block'; window.bgCanvases.waves.start(); }
}

// ==================== ГЛОССАРИЙ ====================
const glossary = {
    'фишинг': 'Фишинг – вид интернет-мошенничества...',
    'брутфорс': 'Брутфорс (перебор паролей) – метод взлома...',
    'перехват сессии': 'Кража cookie-файлов...',
    'вишинг': 'Голосовой фишинг – мошеннические звонки...',
    'сим-своппинг': 'SIM-своппинг – метод...',
    'qr-фишинг': 'QR-фишинг – поддельные QR-коды...',
    'дипфейки': 'Дипфейки – поддельные видео или аудиозаписи...',
    'вредоносные приложения': 'Программы, маскирующиеся под полезные...',
    'спуфинг': 'Спуфинг – подмена номера телефона...',
    'кейлоггеры': 'Кейлоггеры – программы, записывающие нажатия клавиш...',
    'криптоджекинг': 'Криптоджекинг – скрытое использование ресурсов...',
    'социальная инженерия': 'Социальная инженерия – метод манипуляции...'
};
function initGlossary() {
    const container = document.getElementById('learn');
    if (!container) return;
    const textElements = container.querySelectorAll('p, li, h3, h4, .method-card p, .protection-card p, .tip-box p');
    textElements.forEach(el => {
        let html = el.innerHTML;
        for (let [term, def] of Object.entries(glossary)) {
            const regex = new RegExp(`\\b${term}\\b`, 'gi');
            if (regex.test(html)) {
                html = html.replace(regex, match => `<span class="glossary-term" data-term="${match.toLowerCase()}">${match}</span>`);
            }
        }
        el.innerHTML = html;
    });
    document.querySelectorAll('.glossary-term').forEach(term => {
        term.addEventListener('click', (e) => {
            e.stopPropagation();
            const key = term.getAttribute('data-term');
            const def = glossary[key];
            if (def) {
                const titleSpan = document.getElementById('glossaryTitle');
                const textSpan = document.getElementById('glossaryText');
                if (titleSpan) titleSpan.innerText = key.charAt(0).toUpperCase() + key.slice(1);
                if (textSpan) textSpan.innerHTML = def;
                const modal = document.getElementById('glossaryModal');
                if (modal) modal.style.display = 'flex';
            }
        });
    });
}

function formatTips() {
    const tipItems = document.querySelectorAll('.tips-compact li');
    tipItems.forEach(item => {
        const strong = item.querySelector('strong');
        if (strong && strong.nextSibling) {
            let text = strong.nextSibling.textContent || '';
            text = text.trim();
            if (text) {
                const firstLetter = text.charAt(0).toUpperCase();
                const rest = text.slice(1);
                const formattedText = firstLetter + rest;
                const span = document.createElement('span');
                span.className = 'tip-text';
                span.textContent = formattedText;
                strong.nextSibling.textContent = '';
                strong.after(span);
            }
        }
    });
}

// ==================== КНОПКА «ПОДЕЛИТЬСЯ ПРОГРЕССОМ» ====================
async function generateShareImage() {
    const totalLevels = methods.length * difficulties.length;
    let completedCount = 0;
    for (let method of methods) for (let diff of difficulties) if (progress[method.id] && progress[method.id][diff]) completedCount++;
    const percent = Math.round((completedCount / totalLevels) * 100);
    const userName = escapeHtml(window.userProfile ? window.userProfile.name : 'Игрок');
    const completedMethods = methods.filter(m => difficulties.every(diff => progress[m.id] && progress[m.id][diff] === true)).map(m => m.name).join(', ');
    const div = document.createElement('div');
    div.style.cssText = 'position:absolute;top:-9999px;left:-9999px;width:600px;background:#0f172a;color:#e2e8f0;font-family:Segoe UI,sans-serif;border-radius:32px;padding:30px;text-align:center;box-shadow:0 20px 30px rgba(0,0,0,0.4);border:1px solid #2ecc71';
    div.innerHTML = `<div style="font-size:4rem;margin-bottom:20px;">🛡️ CyberGuard</div><h2 style="color:#fbbf24;margin-bottom:16px;">Прогресс игрока</h2><p style="font-size:1.4rem;font-weight:bold;margin-bottom:20px;">${userName}</p><div style="background:#1e293b;border-radius:20px;padding:20px;margin-bottom:20px;"><div style="font-size:2rem;font-weight:bold;color:#2ecc71;">${percent}%</div><div style="font-size:1rem;">пройдено из ${totalLevels} уровней</div><div style="height:12px;background:#334155;border-radius:10px;margin:12px 0;"><div style="width:${percent}%;height:100%;background:linear-gradient(90deg,#2ecc71,#27ae60);border-radius:10px;"></div></div></div>${completedMethods ? `<p><strong style="color:#34d399;">✔ Полностью пройденные темы:</strong><br>${escapeHtml(completedMethods)}</p>` : '<p><em>Пока нет полностью пройденных тем</em></p>'}<p style="margin-top:24px;font-size:0.85rem;color:#94a3b8;">Создано в игре CyberGuard — учись и защищай себя в интернете</p>`;
    document.body.appendChild(div);
    try {
        const canvas = await html2canvas(div, { scale: 2, backgroundColor: null });
        document.body.removeChild(div);
        return canvas;
    } catch (err) {
        document.body.removeChild(div);
        throw err;
    }
}
async function shareProgress() {
    try {
        const canvas = await generateShareImage();
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        const file = new File([blob], 'cyberguard_progress.png', { type: 'image/png' });
        const totalLevels = methods.length * difficulties.length;
        let completedCount = 0;
        for (let method of methods) {
            for (let diff of difficulties) {
                if (progress[method.id]?.[diff]) completedCount++;
            }
        }
        const percent = Math.round((completedCount / totalLevels) * 100);
        if (navigator.share) {
            await navigator.share({
                title: 'Мой прогресс в CyberGuard',
                text: `Я прошёл ${percent}% игры CyberGuard! А ты?`,
                files: [file]
            });
        } else {
            const link = document.createElement('a');
            link.download = 'cyberguard_progress.png';
            link.href = canvas.toDataURL();
            link.click();
            showNotification('Картинка сохранена', 'success');
        }
    } catch (err) {
        if (err.name !== 'AbortError') {
            showNotification('Не удалось поделиться', 'error');
        }
    }
}
function showNotification(message, type = 'success') {
    const existingToast = document.querySelector('.notification-toast');
    if (existingToast) existingToast.remove();
    const toast = document.createElement('div');
    toast.className = `notification-toast ${type}`;
    toast.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i> ${escapeHtml(message)}`;
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.animation = 'slideInRight 0.3s reverse'; setTimeout(() => toast.remove(), 300); }, 3000);
}

// ==================== FIRESTORE И АУТЕНТИФИКАЦИЯ (Email Link) ====================
let currentUser = null;
let currentUserData = null;

async function createUserDocument(uid, displayName, email = null) {
    if (!window.userProfile) {
        window.userProfile = {
            name: displayName || generateRandomUsername(),
            avatar: '🧑',
            theme: 'dark',
            bio: '',
            background: 'default',
            coins: 100,
            score: 0,
            referralCode: generateReferralCode(),
            referralUsed: [],
            lastLoginDate: '',
            streakDays: 1
        };
        localStorage.setItem('userProfile', JSON.stringify(window.userProfile));
    }
    const userRef = window.doc(window.db, "users", uid);
    const newUser = {
        uid: uid,
        displayName: window.userProfile.name,
        email: email,
        createdAt: new Date(),
        coins: window.userProfile.coins,
        score: window.userProfile.score,
        referralCode: window.userProfile.referralCode,
        referralUsed: window.userProfile.referralUsed,
        streak: { days: window.userProfile.streakDays, lastLoginDate: window.userProfile.lastLoginDate },
        progress: progress,
        avatar: window.userProfile.avatar,
        bio: window.userProfile.bio,
        background: window.userProfile.background,
        theme: window.userProfile.theme,
        role: "user"
    };
    await window.setDoc(userRef, newUser);
    return newUser;
}

async function loadFirestoreProfile(uid) {
    console.log('🔵 loadFirestoreProfile для uid:', uid);
    if (!uid) return;
    const userRef = window.doc(window.db, "users", uid);
    const userSnap = await window.getDoc(userRef).catch(err => {
        console.error('❌ Ошибка получения документа:', err);
        return null;
    });
    if (!userSnap) return;

    if (userSnap.exists()) {
        const firestoreData = userSnap.data();
        console.log('✅ Данные из Firestore:', firestoreData);
        window.currentUserData = firestoreData;
        console.log('🔍 currentUserData после установки:', window.currentUserData);
        console.log('🔍 role пользователя:', window.currentUserData?.role);

        // Слияние профиля
        const localProfile = window.userProfile || JSON.parse(localStorage.getItem('userProfile') || '{}');
        let mergedProfile = { ...localProfile };
        if (firestoreData.coins !== undefined) mergedProfile.coins = firestoreData.coins;
        if (firestoreData.score !== undefined) mergedProfile.score = firestoreData.score;
        if (firestoreData.streak) {
            mergedProfile.streakDays = firestoreData.streak.days;
            mergedProfile.lastLoginDate = firestoreData.streak.lastLoginDate;
        }
        if (firestoreData.referralCode) mergedProfile.referralCode = firestoreData.referralCode;
        if (firestoreData.referralUsed) mergedProfile.referralUsed = firestoreData.referralUsed;
        if (firestoreData.displayName) mergedProfile.name = firestoreData.displayName;
        if (firestoreData.avatar) mergedProfile.avatar = firestoreData.avatar;
        if (firestoreData.bio) mergedProfile.bio = firestoreData.bio;
        if (firestoreData.background) mergedProfile.background = firestoreData.background;
        if (firestoreData.theme) mergedProfile.theme = firestoreData.theme;

        window.userProfile = mergedProfile;
        localStorage.setItem('userProfile', JSON.stringify(window.userProfile));

        // Слияние прогресса (главное!)
        if (firestoreData.progress) {
            for (let methodId in firestoreData.progress) {
                if (progress[methodId]) {
                    for (let diff in firestoreData.progress[methodId]) {
                        if (firestoreData.progress[methodId][diff] === true) {
                            progress[methodId][diff] = true;
                        }
                    }
                }
            }
            saveProgress();
        }
        console.log('✅ Прогресс после слияния:', progress);
    } else {
        console.log('⚠️ Документ не найден, создаём новый');
        const newUser = await createUserDocument(uid, window.userProfile.name, window.auth.currentUser?.email);
        window.currentUserData = newUser;
    }

    applyProfileToForm();
    renderLevels();
    updateProgressDisplay();
    applyTheme(window.userProfile.theme);
    if (typeof applyBackground === 'function') applyBackground(window.userProfile.background);
    toggleAdminTab();
    updateCoinsDisplay();
    updateScoreDisplay();
    updateReferralCodeDisplay();
    updateStreakDisplay();
}

async function initAuth() {
    if (!window.auth) { console.warn("Firebase auth not ready yet"); return; }

    // Обработка входа по ссылке из письма (выполняется при загрузке страницы, если в URL есть параметры)
    if (window.isSignInWithEmailLink && window.isSignInWithEmailLink(window.auth, window.location.href)) {
        let email = window.localStorage.getItem('emailForSignIn');
        if (!email) {
            email = prompt('Пожалуйста, введите ваш email для подтверждения входа');
        }
        if (email) {
            try {
                const result = await window.signInWithEmailLink(window.auth, email, window.location.href);
                window.localStorage.removeItem('emailForSignIn');
                showNotification('Добро пожаловать!', 'success');
                // Очищаем URL от параметров, чтобы при обновлении страницы не было повторной обработки
                window.history.pushState({}, document.title, window.location.pathname);
                // Закрываем модальное окно входа, если оно открыто
                const authModal = document.getElementById('authModal');
                if (authModal) authModal.style.display = 'none';
                // Принудительно обновляем состояние пользователя (onAuthStateChanged сработает сам)
                // Никакого location.reload() не нужно – страница уже загружена по ссылке.
            } catch (error) {
                console.error(error);
                showNotification('Ошибка входа: ' + error.message, 'error');
            }
        }
    }

    window.onAuthStateChanged(window.auth, async (user) => {
        authReady = true;
        const welcomeModal = document.getElementById('welcomeModal');
        if (user) {
            isUserAuthenticated = true;
            currentUser = user;
            window.currentUser = user;
            console.log('👤 Пользователь авторизован:', user.email, user.uid);
            await loadFirestoreProfile(user.uid);
            const modal = document.getElementById('authModal');
            if (modal) modal.style.display = 'none';
            if (welcomeModal) welcomeModal.style.display = 'none';
        } else {
            isUserAuthenticated = false;
            currentUser = null;
            window.currentUser = null;
            currentUserData = null;
            if (welcomeModal && welcomeModal.style.display !== 'flex') {
                welcomeModal.style.display = 'flex';
            }
            if (!authModalShown) {
                authModalShown = true;
                showAuthModal();
            }
        }
    });
}

function showAuthModal() {
    if (!authReady) return;
    const modal = document.getElementById('authModal');
    if (modal && modal.style.display !== 'flex') {
        modal.style.display = 'flex';
    }
}

// ==================== АДМИН-ПАНЕЛЬ ====================
let allUsers = [];

function isAdmin() {
    return window.currentUserData && window.currentUserData.role === 'admin';
}

function toggleAdminTab() {
    const adminTab = document.getElementById('adminTabBtn');
    console.log('🟡 toggleAdminTab вызвана, adminTab элемент:', adminTab);
    console.log('🟡 isAdmin() =', isAdmin());
    if (adminTab) adminTab.style.display = isAdmin() ? 'flex' : 'none';
}

async function loadAllUsers() {
    if (!isAdmin()) return;
    const usersListDiv = document.getElementById('usersList');
    if (!usersListDiv) return;
    usersListDiv.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-pulse"></i> Загрузка пользователей...</div>';
    try {
        const { collection, getDocs } = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js");
        const usersCol = collection(window.db, "users");
        const userSnapshots = await getDocs(usersCol);
        allUsers = [];
        userSnapshots.forEach(doc => { allUsers.push({ uid: doc.id, ...doc.data() }); });
        filterUsers();
    } catch (error) {
        console.error(error);
        usersListDiv.innerHTML = '<div class="loading">❌ Ошибка загрузки. Проверьте права доступа.</div>';
    }
}

function renderUsersList(usersToRender = null) {
    const container = document.getElementById('usersList');
    if (!container) return;
    const users = usersToRender !== null ? usersToRender : allUsers;
    if (!users.length) {
        container.innerHTML = '<div class="no-users">👥 Пользователи не найдены</div>';
        return;
    }
    const totalLevels = methods.length * difficulties.length;
    container.innerHTML = users.map(user => {
        let completedCount = 0;
        if (user.progress) {
            for (let method of methods) {
                for (let diff of difficulties) {
                    if (user.progress[method.id]?.[diff]) completedCount++;
                }
            }
        }
        const percent = totalLevels ? Math.round((completedCount / totalLevels) * 100) : 0;
        const isCurrentUser = (currentUser && currentUser.uid === user.uid);
        const roleBadge = user.role === 'admin' ? '<span class="user-badge admin">👑 Админ</span>' : '<span class="user-badge">👤 Пользователь</span>';
        const avatarHtml = (user.avatar && user.avatar.startsWith('data:image'))
            ? `<img src="${user.avatar}" alt="avatar">`
            : (user.avatar || '🧑');
        return `
            <div class="user-card" data-uid="${escapeHtml(user.uid)}">
                <div class="user-header">
                    <div class="user-avatar">${avatarHtml}</div>
                    <div class="user-info">
                        <div class="user-name">
                            ${escapeHtml(user.displayName || 'Без имени')}
                            ${roleBadge}
                            ${isCurrentUser ? '<span class="user-badge" style="background:#3498db;">(Вы)</span>' : ''}
                        </div>
                        <div class="user-email">${escapeHtml(user.email || 'нет email')}</div>
                    </div>
                </div>
                <div class="user-details">
                    <span><i class="fas fa-coins"></i> ${user.coins || 0} монет</span>
                    <span><i class="fas fa-star"></i> ${user.score || 0} очков</span>
                    <span><i class="fas fa-calendar-alt"></i> Серия: ${user.streak?.days || 1} дн.</span>
                    <span><i class="fas fa-chart-line"></i> ${completedCount}/${totalLevels} уровней</span>
                </div>
                <div class="user-progress"><div class="user-progress-fill" style="width: ${percent}%;"></div></div>
                <div class="user-actions">
                    <button class="edit-coins-btn" data-uid="${user.uid}" data-coins="${user.coins || 0}"><i class="fas fa-coins"></i> Редактировать монеты</button>
                    <button class="toggle-role-btn" data-uid="${user.uid}" data-role="${user.role || 'user'}"><i class="fas fa-user-tag"></i> ${user.role === 'admin' ? 'Снять админа' : 'Назначить админа'}</button>
                    <button class="delete-user-btn" data-uid="${user.uid}" ${isCurrentUser ? 'disabled style="opacity:0.5;"' : ''}><i class="fas fa-trash-alt"></i> Удалить</button>
                </div>
            </div>
        `;
    }).join('');

    attachAdminButtons();
}

function attachAdminButtons() {
    document.querySelectorAll('.edit-coins-btn').forEach(btn => {
        btn.removeEventListener('click', handleEditCoins);
        btn.addEventListener('click', handleEditCoins);
    });
    document.querySelectorAll('.toggle-role-btn').forEach(btn => {
        btn.removeEventListener('click', handleToggleRole);
        btn.addEventListener('click', handleToggleRole);
    });
    document.querySelectorAll('.delete-user-btn').forEach(btn => {
        btn.removeEventListener('click', handleDeleteUser);
        btn.addEventListener('click', handleDeleteUser);
    });
}

// ==================== КАСТОМНЫЕ МОДАЛКИ ДЛЯ АДМИНКИ ====================
let pendingEditUid = null;
let pendingRoleUid = null;
let pendingNewRole = null;

function openCoinsInputModal(uid, currentCoins) {
    pendingEditUid = uid;
    const modal = document.getElementById('coinsInputModal');
    const inputField = document.getElementById('coinsInputField');
    const userLabel = document.getElementById('coinsInputUserLabel');
    if (!modal || !inputField || !userLabel) return;

    const user = allUsers.find(u => u.uid === uid);
    userLabel.textContent = user ? (user.displayName || 'Без имени') : uid;
    inputField.value = currentCoins;
    modal.style.display = 'flex';
}

function openRoleConfirmModal(uid, currentRole) {
    pendingRoleUid = uid;
    pendingNewRole = currentRole === 'admin' ? 'user' : 'admin';
    const modal = document.getElementById('roleConfirmModal');
    const title = document.getElementById('roleConfirmTitle');
    const message = document.getElementById('roleConfirmMessage');
    if (!modal || !title || !message) return;

    const user = allUsers.find(u => u.uid === uid);
    const userName = user ? (user.displayName || 'Без имени') : uid;
    title.textContent = `Сменить роль пользователя?`;
    message.textContent = `Назначить роль "${pendingNewRole}" для ${userName}?`;
    modal.style.display = 'flex';
}

async function handleEditCoins(e) {
    e.stopPropagation();
    const btn = e.currentTarget;
    const uid = btn.getAttribute('data-uid');
    const currentCoins = parseInt(btn.getAttribute('data-coins')) || 0;
    openCoinsInputModal(uid, currentCoins);
}

async function handleToggleRole(e) {
    e.stopPropagation();
    const btn = e.currentTarget;
    const uid = btn.getAttribute('data-uid');
    const currentRole = btn.getAttribute('data-role');
    openRoleConfirmModal(uid, currentRole);
}

async function saveCoinsFromModal() {
    if (!pendingEditUid) return;
    const inputField = document.getElementById('coinsInputField');
    const newCoins = parseInt(inputField.value);
    if (isNaN(newCoins) || newCoins < 0) {
        showNotification('Введите корректное количество монет', 'warning');
        return;
    }
    await updateUserField(pendingEditUid, { coins: newCoins });
    showNotification('Монеты обновлены', 'success');
    document.getElementById('coinsInputModal').style.display = 'none';
    pendingEditUid = null;
    await loadAllUsers();
}

async function confirmRoleChange() {
    if (!pendingRoleUid || !pendingNewRole) return;
    await updateUserField(pendingRoleUid, { role: pendingNewRole });
    showNotification(`Роль изменена на ${pendingNewRole}`, 'success');
    document.getElementById('roleConfirmModal').style.display = 'none';
    pendingRoleUid = null;
    pendingNewRole = null;
    await loadAllUsers();
}
async function handleDeleteUser(e) {
    e.stopPropagation();
    const btn = e.currentTarget;
    const uid = btn.getAttribute('data-uid');
    if (confirm(`Удалить пользователя ${uid}? Это действие необратимо.`)) {
        await deleteUser(uid);
        showNotification('Пользователь удалён', 'success');
        await loadAllUsers();
    }
}

function filterUsers() {
    const searchTerm = document.getElementById('adminSearchInput')?.value.trim().toLowerCase();
    if (!searchTerm) {
        filteredUsers = [...allUsers];
    } else {
        filteredUsers = allUsers.filter(user =>
            (user.displayName && user.displayName.toLowerCase().includes(searchTerm)) ||
            (user.email && user.email.toLowerCase().includes(searchTerm))
        );
    }
    renderUsersList(filteredUsers);
}

// ==================== ТАБЛИЦА ЛИДЕРОВ ====================
async function loadLeaderboard() {
    const container = document.getElementById('leaderboardList');
    if (!container) {
        console.warn('❌ Элемент leaderboardList не найден');
        return;
    }
    container.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-pulse"></i> Загрузка лидеров...</div>';
    try {
        const { collection, getDocs } = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js");
        const usersCol = collection(window.db, "users");
        const userSnapshots = await getDocs(usersCol);
        const users = [];
        userSnapshots.forEach(doc => {
            const user = { uid: doc.id, ...doc.data() };
            let completedCount = 0;
            if (user.progress) {
                for (let method of methods) {
                    for (let diff of difficulties) {
                        if (user.progress[method.id]?.[diff]) completedCount++;
                    }
                }
            }
            user.completedLevels = completedCount;
            users.push(user);
        });

        users.sort((a, b) => {
            if (currentLeaderboardSort === 'progress') {
                if (a.completedLevels !== b.completedLevels) return b.completedLevels - a.completedLevels;
                return (b.coins || 0) - (a.coins || 0);
            } else if (currentLeaderboardSort === 'coins') {
                return (b.coins || 0) - (a.coins || 0);
            } else if (currentLeaderboardSort === 'streak') {
                return (b.streak?.days || 0) - (a.streak?.days || 0);
            } else if (currentLeaderboardSort === 'score') {
                return (b.score || 0) - (a.score || 0);
            }
            return 0;
        });

        let limitedUsers = users;
        if (currentLeaderboardLimit > 0) {
            limitedUsers = users.slice(0, currentLeaderboardLimit);
        }
        leaderboardData = limitedUsers;
        renderLeaderboard(limitedUsers);
    } catch (error) {
        console.error(error);
        container.innerHTML = '<div class="loading">❌ Ошибка загрузки лидеров</div>';
    }
}

function renderLeaderboard(users) {
    const container = document.getElementById('leaderboardList');
    if (!container) return;
    if (!users.length) {
        container.innerHTML = '<div class="no-users">🏆 Нет данных для отображения</div>';
        return;
    }
    const currentUserUid = window.auth?.currentUser?.uid;
    const totalLevels = methods.length * difficulties.length;
    container.innerHTML = `
        <div class="leaderboard-table">
            <div class="leaderboard-header-row">
                <span class="rank">#</span>
                <span class="avatar">Аватар</span>
                <span class="name">Имя</span>
                <span class="progress">Уровни</span>
                <span class="coins">Монеты</span>
                <span class="streak">🔥 Серия</span>
                <span class="score">⭐ Очки</span>
            </div>
            ${users.map((user, idx) => {
        const isCurrentUser = (user.uid === currentUserUid);
        const rank = idx + 1;
        let medal = '';
        if (rank === 1) medal = '🥇 ';
        else if (rank === 2) medal = '🥈 ';
        else if (rank === 3) medal = '🥉 ';
        const avatarHtml = (user.avatar && user.avatar.startsWith('data:image'))
            ? `<img src="${user.avatar}" alt="avatar">`
            : (user.avatar || '🧑');
        return `
                    <div class="leaderboard-row ${isCurrentUser ? 'current-user-row' : ''}" data-uid="${user.uid}">
                        <span class="rank">${medal}${rank}</span>
                        <span class="avatar">${avatarHtml}</span>
                        <span class="name">${escapeHtml(user.displayName || 'Без имени')}</span>
                        <span class="progress">${user.completedLevels || 0} / ${totalLevels}</span>
                        <span class="coins">${user.coins || 0}</span>
                        <span class="streak">${user.streak?.days || 0}</span>
                        <span class="score">${user.score || 0}</span>
                    </div>
                `;
    }).join('')}
        </div>
    `;
}

async function updateUserField(uid, updates) {
    const userRef = window.doc(window.db, "users", uid);
    await window.updateDoc(userRef, updates);
}

async function deleteUser(uid) {
    const { deleteDoc } = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js");
    const userRef = window.doc(window.db, "users", uid);
    await deleteDoc(userRef);
    showNotification('Документ пользователя удалён. Для полного удаления аккаунта используйте Firebase Console.', 'warning');
}

// ==================== КНОПКА ВЫХОДА ====================
function showLogoutConfirm() {
    const modal = document.getElementById('confirmLogoutModal');
    if (modal) modal.style.display = 'flex';
}

async function confirmLogout() {
    authModalShown = false;
    authReady = false;
    try {
        if (window.auth && window.auth.currentUser) {
            await window.auth.signOut();
            showNotification('Вы вышли из аккаунта', 'success');
            const modal = document.getElementById('confirmLogoutModal');
            if (modal) modal.style.display = 'none';
            setTimeout(() => location.reload(), 500);
        } else {
            const modal = document.getElementById('confirmLogoutModal');
            if (modal) modal.style.display = 'none';
        }
    } catch (error) {
        console.error('Ошибка выхода:', error);
        showNotification('Ошибка выхода', 'error');
    }
}

function cancelLogout() {
    const modal = document.getElementById('confirmLogoutModal');
    if (modal) modal.style.display = 'none';
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
document.addEventListener('DOMContentLoaded', () => {
    loadProgress();
    renderLevels();
    updateProgressDisplay();
    loadProfile();
    initAvatarSelector();
    initAvatarUpload();
    initBgButtons();
    window.bgCanvases = initBackgroundEffects();
    applyBackground(window.userProfile ? window.userProfile.background : 'default');

    // Отправка ссылки для входа (Email Link)
    const sendSignInLinkBtn = document.getElementById('sendSignInLinkBtn');
    if (sendSignInLinkBtn) {
        sendSignInLinkBtn.addEventListener('click', async () => {
            const email = document.getElementById('authEmail')?.value.trim();
            if (!email) {
                showNotification('Введите email', 'warning');
                return;
            }
            const actionCodeSettings = {
                url: window.location.href,
                handleCodeInApp: true
            };
            try {
                await window.sendSignInLinkToEmail(window.auth, email, actionCodeSettings);
                window.localStorage.setItem('emailForSignIn', email);

                // Показываем красивое сообщение об успешной отправке
                const authModal = document.getElementById('authModal');
                const modalContent = document.querySelector('#authModal .auth-modal-content');
                if (modalContent) {
                    modalContent.innerHTML = `
<div class="auth-header premium-email-sent" style="padding: 0 15px;">
    <div class="email-sent-icon-wrapper">
        <i class="fas fa-envelope-open-text"></i>
    </div>
    <h3 style="margin-top: 25px; font-size: 2.2rem; font-weight: 700; background: linear-gradient(135deg, #4ade80, #2ecc71); -webkit-background-clip: text; background-clip: text; color: transparent;">Письмо отправлено!</h3>
    <p style="margin-top: 20px; color: #cbd5e1; font-size: 1rem; letter-spacing: 0.3px;">Ссылка для входа отправлена на</p>
    <div class="email-badge">
        <i class="fas fa-envelope"></i>
        <span>${escapeHtml(email)}</span>
    </div>
    
    <div class="email-instruction-box">
        <div class="instruction-item">
            <div class="instruction-icon"><i class="fas fa-inbox"></i></div>
            <div class="instruction-text">
                <strong>Проверьте почту</strong>
                <span>Включая папку «Спам», если письма нет во «Входящих»</span>
            </div>
        </div>
        <div class="instruction-item">
            <div class="instruction-icon"><i class="fas fa-link"></i></div>
            <div class="instruction-text">
                <strong>Перейдите по ссылке</strong>
                <span>Вы сразу попадёте в игру — без пароля и лишних действий</span>
            </div>
        </div>
        <div class="instruction-item">
            <div class="instruction-icon"><i class="fas fa-hourglass-half"></i></div>
            <div class="instruction-text">
                <strong>Ссылка действительна 1 час</strong>
                <span>Если не успеете, запросите новую ссылку</span>
            </div>
        </div>
    </div>
</div>
`;
                    const closeBtn = modalContent.querySelector('.close-auth');
                    if (closeBtn) closeBtn.style.display = 'none';
                    authModal.style.pointerEvents = 'auto';
                    document.removeEventListener('keydown', closeOnEsc);
                    document.addEventListener('keydown', closeOnEsc);
                    function closeOnEsc(e) {
                        if (e.key === 'Escape') e.preventDefault();
                    }
                }
            } catch (error) {
                console.error(error);
                if (error.code === 'auth/quota-exceeded') {
                    // Показываем модальное окно вместо уведомления
                    const quotaModal = document.getElementById('quotaExceededModal');
                    if (quotaModal) quotaModal.style.display = 'flex';
                } else {
                    showNotification('Ошибка отправки: ' + error.message, 'error');
                }
            }
        });
        const searchInput = document.getElementById('adminSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', () => filterUsers());

            const leaderboardSort = document.getElementById('leaderboardSort');
            const leaderboardLimit = document.getElementById('leaderboardLimit');
            if (leaderboardSort) {
                leaderboardSort.addEventListener('change', (e) => {
                    currentLeaderboardSort = e.target.value;
                    loadLeaderboard();
                });
            }
            if (leaderboardLimit) {
                leaderboardLimit.addEventListener('change', (e) => {
                    currentLeaderboardLimit = parseInt(e.target.value);
                    loadLeaderboard();
                });
            }
        }
    }

    // Google вход
    document.getElementById('googleLoginBtn')?.addEventListener('click', async () => {
        try {
            const provider = new window.GoogleAuthProvider();
            const result = await window.signInWithPopup(window.auth, provider);
            showNotification(`Добро пожаловать, ${result.user.displayName || 'пользователь'}!`, 'success');
            document.getElementById('authModal').style.display = 'none';
        } catch (error) {
            console.error(error);
            if (error.code === 'auth/operation-not-allowed') {
                showNotification('Вход через Google не настроен в Firebase Console', 'error');
            } else {
                showNotification('Ошибка входа через Google: ' + error.message, 'error');
            }
        }
    });



    // Магазин подсказок
    document.getElementById('buyHintBtn')?.addEventListener('click', () => {
        if (!currentCase) return;
        if (!window.userProfile) return;
        const hintCost = 15;
        if (window.userProfile.coins >= hintCost) {
            window.userProfile.coins -= hintCost;
            localStorage.setItem('userProfile', JSON.stringify(window.userProfile));
            updateCoinsDisplay();
            const hintDiv = document.getElementById('hintMessage');
            if (hintDiv) {
                hintDiv.innerHTML = `<i class="fas fa-info-circle"></i> ${escapeHtml(currentCase.hintText)}`;
            }
            document.getElementById('buyHintBtn').disabled = true;
            document.getElementById('buyHintBtn').style.opacity = '0.5';
            if (window.auth && window.auth.currentUser) {
                const uid = window.auth.currentUser.uid;
                const userRef = window.doc(window.db, "users", uid);
                window.updateDoc(userRef, { coins: window.userProfile.coins }).catch(console.error);
            }
            showNotification(`Вы купили подсказку! Осталось монет: ${window.userProfile.coins}`, 'success');
        } else {
            showNotification(`Недостаточно монет. Нужно ${hintCost}, у вас ${window.userProfile.coins}`, 'error');
        }
    });

    // Остальные обработчики
    const themeBtn = document.getElementById('quickThemeToggle');
    if (themeBtn) {
        function updateThemeButton() {
            const isLight = document.body.classList.contains('light-theme');
            themeBtn.innerHTML = isLight ? '<i class="fas fa-sun"></i> <span>Светлая</span>' : '<i class="fas fa-moon"></i> <span>Тёмная</span>';
        }
        function applyThemeAndSave(theme) {
            if (theme === 'light') {
                document.body.classList.add('light-theme');
                document.body.classList.remove('dark-theme');
            } else {
                document.body.classList.add('dark-theme');
                document.body.classList.remove('light-theme');
            }
            if (window.userProfile) window.userProfile.theme = theme;
            localStorage.setItem('userProfile', JSON.stringify(window.userProfile));
            localStorage.setItem('userProfileTheme', theme);   // ← добавить
            updateThemeButton();
            const currentBg = document.getElementById('profileBg')?.value;
            if (currentBg && currentBg !== 'default' && typeof applyBackground === 'function') applyBackground(currentBg);
        }
        // Определяем тему: сначала из userProfile, затем из localStorage, иначе 'dark'
        let savedTheme = 'dark';
        if (window.userProfile && window.userProfile.theme) {
            savedTheme = window.userProfile.theme;
        } else {
            const storedTheme = localStorage.getItem('userProfileTheme');
            if (storedTheme === 'light' || storedTheme === 'dark') savedTheme = storedTheme;
        }
        applyThemeAndSave(savedTheme);
        themeBtn.addEventListener('click', () => {
            const newTheme = document.body.classList.contains('light-theme') ? 'dark' : 'light';
            applyThemeAndSave(newTheme);
        });
    }

    document.getElementById('editProfileBtn')?.addEventListener('click', startEdit);
    document.getElementById('saveProfileBtn')?.addEventListener('click', saveProfile);
    document.getElementById('cancelProfileBtn')?.addEventListener('click', cancelEdit);
    document.getElementById('getCertificateBtnLevels')?.addEventListener('click', generateCertificate);
    document.getElementById('getCertificateBtn')?.addEventListener('click', generateCertificate);
    document.getElementById('resetProgressBtn')?.addEventListener('click', () => { document.getElementById('resetConfirmModal').style.display = 'flex'; });
    document.getElementById('confirmResetBtn')?.addEventListener('click', confirmReset);
    document.getElementById('cancelResetBtn')?.addEventListener('click', closeResetModal);
    document.querySelector('.close-reset')?.addEventListener('click', closeResetModal);

    const securityModal = document.getElementById('securityModal');
    document.getElementById('openSecurityModal')?.addEventListener('click', (e) => { e.preventDefault(); if (securityModal) securityModal.style.display = 'flex'; });
    document.querySelector('.close-security')?.addEventListener('click', () => { if (securityModal) securityModal.style.display = 'none'; });
    document.querySelector('.security-close-btn')?.addEventListener('click', () => { if (securityModal) securityModal.style.display = 'none'; });

    const levelModal = document.getElementById('levelModal');
    document.querySelector('.close-level')?.addEventListener('click', () => {
        if (levelModal) levelModal.style.display = 'none';
        const hintDiv = document.getElementById('hintMessage');
        if (hintDiv) hintDiv.innerHTML = '';
        const buyBtn = document.getElementById('buyHintBtn');
        if (buyBtn) { buyBtn.disabled = false; buyBtn.style.opacity = '1'; }
    });
    document.getElementById('levelNextBtn')?.addEventListener('click', () => { if (levelModal) levelModal.style.display = 'none'; renderLevels(); });

    const certificateModal = document.getElementById('certificateModal');
    document.querySelector('.close-certificate')?.addEventListener('click', () => { if (certificateModal) certificateModal.style.display = 'none'; });
    document.getElementById('downloadCertificateBtn')?.addEventListener('click', downloadCertificate);

    const glossaryModal = document.getElementById('glossaryModal');
    document.querySelector('.close-glossary')?.addEventListener('click', () => { if (glossaryModal) glossaryModal.style.display = 'none'; });

    document.getElementById('shareProgressBtn')?.addEventListener('click', shareProgress);
    document.getElementById('copyReferralCodeBtn')?.addEventListener('click', copyReferralCode);
    document.getElementById('copyReferralLinkBtn')?.addEventListener('click', copyReferralLink);
    document.getElementById('activateReferralBtn')?.addEventListener('click', activateReferralCode);

    document.getElementById('logoutProfileBtn')?.addEventListener('click', showLogoutConfirm);
    document.getElementById('confirmLogoutBtn')?.addEventListener('click', confirmLogout);
    document.getElementById('cancelLogoutBtn')?.addEventListener('click', cancelLogout);


    document.getElementById('adminTabBtn')?.addEventListener('click', () => { if (isAdmin()) loadAllUsers(); });
    document.getElementById('refreshUsersBtn')?.addEventListener('click', () => { if (isAdmin()) loadAllUsers(); });

    initGlossary();
    formatTips();

    const urlParams = new URLSearchParams(window.location.search);
    const refCode = urlParams.get('ref');
    if (window.userProfile && refCode && refCode !== window.userProfile.referralCode && !window.userProfile.referralUsed.includes(refCode)) {
        setTimeout(() => {
            if (confirm(`Активировать реферальный код "${refCode}"? Вы получите 50 монет.`)) {
                window.userProfile.coins += 50;
                window.userProfile.referralUsed.push(refCode);
                localStorage.setItem('userProfile', JSON.stringify(window.userProfile));
                updateCoinsDisplay();
                showNotification(`Реферальный код активирован! +50 монет`, 'success');
                if (window.currentUser && window.currentUserData) {
                    const userRef = window.doc(window.db, "users", window.currentUser.uid);
                    window.updateDoc(userRef, { coins: window.userProfile.coins, referralUsed: window.userProfile.referralUsed }).catch(console.error);
                }
                window.history.replaceState({}, document.title, window.location.pathname);
            }
        }, 500);
    }

    // Инициализация кастомных модалок для админки
    const coinsInputModal = document.getElementById('coinsInputModal');
    if (coinsInputModal) {
        document.getElementById('coinsInputSaveBtn')?.addEventListener('click', saveCoinsFromModal);
        document.getElementById('coinsInputCancelBtn')?.addEventListener('click', () => {
            coinsInputModal.style.display = 'none';
            pendingEditUid = null;
        });
        coinsInputModal.addEventListener('click', (e) => {
            if (e.target === coinsInputModal) {
                coinsInputModal.style.display = 'none';
                pendingEditUid = null;
            }
        });
    }

    const roleModal = document.getElementById('roleConfirmModal');
    if (roleModal) {
        document.getElementById('roleConfirmYesBtn')?.addEventListener('click', confirmRoleChange);
        document.getElementById('roleConfirmNoBtn')?.addEventListener('click', () => {
            roleModal.style.display = 'none';
            pendingRoleUid = null;
        });
        roleModal.addEventListener('click', (e) => {
            if (e.target === roleModal) {
                roleModal.style.display = 'none';
                pendingRoleUid = null;
            }
        });
    }

    function waitForFirebase() {
        if (window.auth && window.db) initAuth();
        else setTimeout(waitForFirebase, 200);
    }


    waitForFirebase();
    // Закрытие модального окна ошибки лимита писем
    const quotaModal = document.getElementById('quotaExceededModal');
    const closeQuotaBtn = document.getElementById('closeQuotaModal');
    if (closeQuotaBtn) {
        closeQuotaBtn.addEventListener('click', () => {
            if (quotaModal) quotaModal.style.display = 'none';
        });
    }
    // (Опционально) Закрытие по клику на фон – если нужно, раскомментируйте
    // if (quotaModal) {
    //     window.addEventListener('click', (e) => {
    //         if (e.target === quotaModal) quotaModal.style.display = 'none';
    //     });
    // }
});