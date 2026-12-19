import type { LangCode } from "@/hooks/use-language.ts";
import { DEFAULT_QR_CONTENT, type QrTranslatableKey } from "@/lib/qr-landing.ts";

type QrText = {
  ratingLabels: [string, string, string, string, string];
  howWasIt: string;
  ratingAria: string;
  outOf: (n: number) => string;
  sorry: string;
  comment: string;
  commentNegativePh: string;
  commentPositivePh: string;
  contact: string;
  optional: string;
  contactPh: string;
  chooseRating: string;
  tellWhatWrong: string;
  sendFailed: string;
  noPlatformUrl: string;
  copiedToast: string;
  copyHint: string;
  sending: string;
  sendToManager: string;
  redirecting: string;
  goTo: (name: string) => string;
  reviewTitle: (name: string) => string;
  sentTitle: string;
  close: string;
  loading: string;
  language: string;
  menuTitle: string;
  menuLoading: string;
  menuError: string;
  openPdf: string;
  download: string;
  pages: string;
};

/** Fixed interface texts of the QR landing (/qr) and the PDF menu (/qr/menu). */
export const qrText: Record<LangCode, QrText> = {
  ru: {
    ratingLabels: ["Очень плохо", "Плохо", "Нормально", "Хорошо", "Отлично"],
    howWasIt: "Как вам у нас?",
    ratingAria: "Оценка",
    outOf: (n) => `${n} из 5`,
    sorry: "Нам очень жаль. Ваш отзыв сразу получит управляющий — он лично разберётся в ситуации.",
    comment: "Комментарий",
    commentNegativePh: "Расскажите, что пошло не так",
    commentPositivePh: "Напишите пару слов — мы скопируем текст, чтобы вы могли вставить его в отзыв",
    contact: "Контакт для связи",
    optional: "(необязательно)",
    contactPh: "+998 90 123 45 67 или @username",
    chooseRating: "Выберите оценку от 1 до 5",
    tellWhatWrong: "Пожалуйста, расскажите, что пошло не так",
    sendFailed: "Не удалось отправить отзыв. Попробуйте ещё раз",
    noPlatformUrl: "Ссылка на эту площадку пока не настроена. Попробуйте другую",
    copiedToast: "Текст отзыва скопирован — вставьте его на странице площадки",
    copyHint: "Текст комментария скопируется — останется только вставить его",
    sending: "Отправляем…",
    sendToManager: "Отправить управляющему",
    redirecting: "Переходим…",
    goTo: (name) => `Перейти в ${name}`,
    reviewTitle: (name) => `Отзыв — ${name}`,
    sentTitle: "Отзыв отправлен",
    close: "Закрыть",
    loading: "Загрузка",
    language: "Язык",
    menuTitle: "Меню Mado",
    menuLoading: "Загружаем меню…",
    menuError: "Не удалось загрузить меню.",
    openPdf: "Открыть PDF",
    download: "Скачать",
    pages: "стр.",
  },
  uz: {
    ratingLabels: ["Juda yomon", "Yomon", "O'rtacha", "Yaxshi", "A'lo"],
    howWasIt: "Sizga bizda yoqdimi?",
    ratingAria: "Baho",
    outOf: (n) => `5 dan ${n}`,
    sorry: "Juda afsusdamiz. Fikringizni darhol boshqaruvchi oladi va vaziyatni shaxsan ko'rib chiqadi.",
    comment: "Izoh",
    commentNegativePh: "Nima noto'g'ri bo'lganini yozing",
    commentPositivePh: "Bir-ikki so'z yozing — matnni nusxalaymiz, uni sharhga qo'yishingiz mumkin",
    contact: "Bog'lanish uchun kontakt",
    optional: "(ixtiyoriy)",
    contactPh: "+998 90 123 45 67 yoki @username",
    chooseRating: "1 dan 5 gacha baho tanlang",
    tellWhatWrong: "Iltimos, nima noto'g'ri bo'lganini yozing",
    sendFailed: "Sharhni yuborib bo'lmadi. Qayta urinib ko'ring",
    noPlatformUrl: "Bu platforma havolasi hali sozlanmagan. Boshqasini tanlang",
    copiedToast: "Sharh matni nusxalandi — uni platforma sahifasiga qo'ying",
    copyHint: "Izoh matni nusxalanadi — faqat qo'yish qoladi",
    sending: "Yuborilmoqda…",
    sendToManager: "Boshqaruvchiga yuborish",
    redirecting: "O'tilmoqda…",
    goTo: (name) => `${name} ga o'tish`,
    reviewTitle: (name) => `Sharh — ${name}`,
    sentTitle: "Sharh yuborildi",
    close: "Yopish",
    loading: "Yuklanmoqda",
    language: "Til",
    menuTitle: "Mado menyusi",
    menuLoading: "Menyu yuklanmoqda…",
    menuError: "Menyuni yuklab bo'lmadi.",
    openPdf: "PDF ni ochish",
    download: "Yuklab olish",
    pages: "bet",
  },
  en: {
    ratingLabels: ["Very bad", "Bad", "Okay", "Good", "Excellent"],
    howWasIt: "How was your visit?",
    ratingAria: "Rating",
    outOf: (n) => `${n} out of 5`,
    sorry: "We're very sorry. The manager will receive your feedback right away and look into it personally.",
    comment: "Comment",
    commentNegativePh: "Tell us what went wrong",
    commentPositivePh: "Write a few words — we'll copy the text so you can paste it into your review",
    contact: "Contact",
    optional: "(optional)",
    contactPh: "+998 90 123 45 67 or @username",
    chooseRating: "Choose a rating from 1 to 5",
    tellWhatWrong: "Please tell us what went wrong",
    sendFailed: "Could not send your feedback. Please try again",
    noPlatformUrl: "This platform's link is not set up yet. Please try another one",
    copiedToast: "Review text copied — paste it on the platform's page",
    copyHint: "Your comment will be copied — you'll just need to paste it",
    sending: "Sending…",
    sendToManager: "Send to the manager",
    redirecting: "Opening…",
    goTo: (name) => `Go to ${name}`,
    reviewTitle: (name) => `Review — ${name}`,
    sentTitle: "Feedback sent",
    close: "Close",
    loading: "Loading",
    language: "Language",
    menuTitle: "Mado menu",
    menuLoading: "Loading the menu…",
    menuError: "Could not load the menu.",
    openPdf: "Open PDF",
    download: "Download",
    pages: "pages",
  },
  tr: {
    ratingLabels: ["Çok kötü", "Kötü", "İdare eder", "İyi", "Mükemmel"],
    howWasIt: "Ziyaretiniz nasıldı?",
    ratingAria: "Puan",
    outOf: (n) => `5 üzerinden ${n}`,
    sorry: "Çok üzgünüz. Yorumunuz hemen müdüre iletilecek ve konuyla bizzat ilgilenecek.",
    comment: "Yorum",
    commentNegativePh: "Neyin yanlış gittiğini anlatın",
    commentPositivePh: "Birkaç kelime yazın — metni kopyalayacağız, yorumunuza yapıştırabilirsiniz",
    contact: "İletişim",
    optional: "(isteğe bağlı)",
    contactPh: "+998 90 123 45 67 veya @username",
    chooseRating: "1 ile 5 arasında bir puan seçin",
    tellWhatWrong: "Lütfen neyin yanlış gittiğini anlatın",
    sendFailed: "Yorum gönderilemedi. Lütfen tekrar deneyin",
    noPlatformUrl: "Bu platformun bağlantısı henüz ayarlanmadı. Başka birini deneyin",
    copiedToast: "Yorum metni kopyalandı — platform sayfasına yapıştırın",
    copyHint: "Yorumunuz kopyalanacak — sadece yapıştırmanız yeterli",
    sending: "Gönderiliyor…",
    sendToManager: "Müdüre gönder",
    redirecting: "Açılıyor…",
    goTo: (name) => `${name} sayfasına git`,
    reviewTitle: (name) => `Yorum — ${name}`,
    sentTitle: "Yorum gönderildi",
    close: "Kapat",
    loading: "Yükleniyor",
    language: "Dil",
    menuTitle: "Mado menüsü",
    menuLoading: "Menü yükleniyor…",
    menuError: "Menü yüklenemedi.",
    openPdf: "PDF'i aç",
    download: "İndir",
    pages: "sayfa",
  },
};

/** Standard page texts per language, used when the admin has not written a translation. */
export const QR_DEFAULT_TEXTS: Record<LangCode, Record<QrTranslatableKey, string>> = {
  ru: {
    restaurant_name: DEFAULT_QR_CONTENT.restaurant_name,
    subtitle: DEFAULT_QR_CONTENT.subtitle,
    reviews_title: DEFAULT_QR_CONTENT.reviews_title,
    reviews_subtitle: DEFAULT_QR_CONTENT.reviews_subtitle,
    menu_button_text: DEFAULT_QR_CONTENT.menu_button_text,
    footer_text: DEFAULT_QR_CONTENT.footer_text,
    thank_you_text: DEFAULT_QR_CONTENT.thank_you_text,
  },
  uz: {
    restaurant_name: DEFAULT_QR_CONTENT.restaurant_name,
    subtitle: "Bizga tashrif buyurganingiz uchun rahmat!",
    reviews_title: "Taassurotlaringiz bilan bo'lishing",
    reviews_subtitle: "Fikringiz bizga yanada yaxshi bo'lishga yordam beradi",
    menu_button_text: "Menyuni ko'rish",
    footer_text: "Sizni yana kutib qolamiz ❤️",
    thank_you_text: "Rahmat! Fikringizni boshqaruvchiga yetkazdik, tez orada ko'rib chiqamiz",
  },
  en: {
    restaurant_name: DEFAULT_QR_CONTENT.restaurant_name,
    subtitle: "Thank you for visiting us!",
    reviews_title: "Share your impressions",
    reviews_subtitle: "Your feedback helps us get better",
    menu_button_text: "View menu",
    footer_text: "We look forward to seeing you again ❤️",
    thank_you_text: "Thank you! We've passed your feedback to the manager and will look into it shortly",
  },
  tr: {
    restaurant_name: DEFAULT_QR_CONTENT.restaurant_name,
    subtitle: "Bizi ziyaret ettiğiniz için teşekkürler!",
    reviews_title: "İzlenimlerinizi paylaşın",
    reviews_subtitle: "Yorumunuz daha iyi olmamıza yardımcı olur",
    menu_button_text: "Menüyü görüntüle",
    footer_text: "Sizi tekrar görmekten mutluluk duyarız ❤️",
    thank_you_text: "Teşekkürler! Yorumunuzu müdüre ilettik, en kısa sürede ilgileneceğiz",
  },
};
