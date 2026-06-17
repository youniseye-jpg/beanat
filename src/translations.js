export const languageOptions = [
  { key: 'ar', label: 'العربية', dir: 'rtl' },
  { key: 'ku', label: 'کوردی', dir: 'rtl' },
  { key: 'fa', label: 'فارسی', dir: 'rtl' },
  { key: 'en', label: 'English', dir: 'ltr' },
  { key: 'tr', label: 'Türkçe', dir: 'ltr' },
  { key: 'tk', label: 'Türkmençe', dir: 'ltr' },
  { key: 'ru', label: 'Русский', dir: 'ltr' },
  { key: 'de', label: 'Deutsch', dir: 'ltr' },
  { key: 'hi', label: 'हिन्दी', dir: 'ltr' },
  { key: 'zh', label: '中文', dir: 'ltr' },
];

const ar = {
  app_name: 'All Optics', home: 'الرئيسية', records: 'السجلات', sale: 'البيع', more: 'المزيد', back: 'رجوع',
  today_overview: 'لوحة اليوم', customers: 'الزبائن', inventory: 'المخزون', debts: 'الديون', expenses: 'المصاريف',
  quick_add: 'إضافات سريعة', add_inventory: 'إضافة مخزون', add_customer: 'إضافة زبون', add_debt: 'إضافة دين', add_maintenance: 'إضافة صيانة',
  app_notes: 'الملاحظات', calculator: 'الحاسبة', invoices: 'الفواتير', general_management: 'الإدارة العامة', alerts: 'تنبيهات', local_save: 'الحفظ المحلي مفعل',
  quick_edit_hint: 'اضغط مطولًا على أي كرت لإضافته إلى الإضافات السريعة', no_quick_shortcuts: 'لا توجد إضافات سريعة',
  search_customers: 'بحث في الزبائن', search_inventory: 'بحث في المخزون', customer_summary: 'ملخص الزبائن', exams: 'الفحوصات', phone: 'الهاتف', category: 'التصنيف', birthday: 'تاريخ الميلاد', not_set: 'غير محدد', old_exam: 'الفحص القديم', new_exam: 'الفحص الجديد', edit: 'تعديل', delete: 'حذف', pin_note: 'تثبيت', unpin_note: 'إلغاء التثبيت', normal: 'عادي', gold: 'ذهبي', silver: 'فضي', has_debt: 'عليه دين', follow_up: 'متابعة', name: 'الاسم', address: 'العنوان', notes: 'ملاحظات', eye_exam: 'فحص العين', add_exam: 'إضافة فحص', exam_note: 'ملاحظة الفحص', exam_hint: 'يمكن إضافة أكثر من فحص لنفس الزبون، والفحص الجديد يظهر في البطاقة.', save_customer: 'حفظ الزبون', edit_customer: 'تعديل الزبون', customer_saved: 'تم حفظ الزبون', no_customers: 'لا يوجد زبائن',
  product_name: 'اسم المنتج', type: 'النوع', company: 'الشركة', quantity: 'الكمية', min_quantity: 'الحد الأدنى', buy_price: 'سعر الشراء', sell_price: 'سعر البيع', location: 'الموقع', barcode: 'باركود المنتج', custom_type: 'نوع مخصص', save_inventory: 'حفظ المخزون', edit_inventory: 'تعديل مخزون', no_inventory: 'لا توجد مواد في المخزون', inventory_summary: 'ملخص المخزون', low_stock: 'قليل', value: 'القيمة',
  pos_desc: 'بيع سريع مع سلة وفاتورة وتحديث للمخزون', product_barcode: 'باركود المنتج', sale_return_cart: 'سلة البيع والمرتجعات', empty_cart: 'سلة البيع فارغة', optional_customer: 'زبون اختياري', show_customer_details: 'إظهار تفاصيل الزبون', invoice_discount: 'خصم الفاتورة', percent_discount: 'خصم بالنسبة %', amount_discount: 'خصم بالمبلغ', partial_payment: 'مبلغ الدفع الجزئي', add_to_cart: 'إضافة للسلة', complete_sale: 'إتمام البيع', cart: 'السلة', total: 'المجموع', paid: 'المدفوع', remaining: 'المتبقي', payment_type: 'نوع الدفع', cash: 'نقد', credit: 'آجل', sale_success: 'تم البيع', sale_failed: 'فشل البيع', quantity_not_available: 'الكمية غير كافية', without_customer: 'بدون زبون', new_sale: 'بيع جديد',
  global_search: 'البحث العام', global_search_desc: 'بحث في كل بيانات التطبيق', calculator_desc: 'حاسبة كاملة داخل التطبيق', notes_desc: 'ملاحظات متزامنة بين الأجهزة', reports: 'التقارير', reports_desc: 'كل التقارير داخل التطبيق', sales_center: 'قسم البيع والمال', sales_center_desc: 'الفواتير، المرتجعات، المصاريف والمشتريات', general_management_desc: 'كل الإدارات في مكان واحد', system_center: 'النظام والأمان', system_center_desc: 'النسخ الاحتياطي، السلة والأمان', settings_center: 'الشكل والإعدادات', settings_center_desc: 'المظهر واللغة', about: 'حول التطبيق', about_desc: 'شرح مختصر عن التطبيق',
  report_filter: 'فلترة التاريخ', filter_hint: 'اترك التاريخين فارغين لعرض الكل. إذا اخترت من فقط يظهر ذلك اليوم، وإذا اخترت إلى فقط يظهر كل ما قبل ذلك التاريخ.', from_date: 'من تاريخ', to_date: 'إلى تاريخ', year: 'السنة', month: 'الشهر', day: 'اليوم', calendar: 'التقويم', reset: 'تصفير', management: 'الإدارة', pdf: 'PDF', excel: 'EXCEL', word: 'WORD', customer_reports: 'تقارير الزبائن', inventory_reports: 'تقارير المخزون', maintenance_reports: 'تقارير الصيانة', debt_reports: 'تقارير الديون', invoice_reports: 'تقارير الفواتير', sales_reports: 'تقارير المبيعات', profit_raw_report: 'تقرير الربح الخام', profit_normal_report: 'تقرير الربح الصافي', expense_reports: 'تقارير المصاريف', return_reports: 'تقارير المرتجعات', stock_movement_management: 'إدارة حركة المخزون',
  invoice_management: 'إدارة الفواتير', expense_management: 'إدارة المصاريف', return_management: 'إدارة المرتجعات', customer_management: 'إدارة الزبائن', inventory_management: 'إدارة المخزون', debt_management: 'إدارة الديون', maintenance_management: 'إدارة الصيانة', supplier_management: 'إدارة الموردين', customer_management_desc: 'إضافة، عرض، بحث، تعديل الزبائن', inventory_management_desc: 'إطارات، عدسات، نواقص، مواقع التخزين', debt_management_desc: 'إضافة ومتابعة الديون', maintenance_management_desc: 'صيانة النظارات ومتابعتها', invoice_management_desc: 'عرض وتصدير الفواتير', expense_management_desc: 'عرض وتصدير المصاريف', return_management_desc: 'عرض وتصدير المرتجعات', stock_movements_desc: 'بيع وشراء وإرجاع وتعديل', view_content: 'عرض المحتوى', export_management: 'تصدير الإدارة', management_tools: 'أدوات الإدارة', management_tools_desc: 'بحث وتصدير وتعديل حسب القسم', all_customers: 'كل الزبائن', all_inventory: 'كل المخزون', all_debts: 'كل الديون', all_maintenance: 'كل الصيانة', all_invoices: 'كل الفواتير', all_expenses: 'كل المصاريف', all_returns: 'كل المرتجعات', all_stock_movements: 'كل حركة المخزون',
  closing: 'الإغلاق', daily_close: 'الإغلاق اليومي', custom_close: 'إغلاق بين تاريخين', close_since_last: 'إغلاق منذ آخر إغلاق', daily_close_desc: 'تقرير نهاية اليوم والصندوق', sales_today: 'مبيعات اليوم', returns: 'المرتجعات', stock_movements: 'حركة المخزون', purchases: 'المشتريات', add_expense: 'إضافة مصروف', save: 'حفظ', saved: 'تم الحفظ', cancelled: 'تم الإلغاء', confirm_delete: 'تأكيد الحذف', restore: 'استرجاع', restored: 'تم الاسترجاع', delete_permanently: 'حذف نهائي', confirm_permanent_delete: 'تأكيد الحذف النهائي', deleted_permanently: 'تم الحذف النهائي',
  backup: 'النسخ الاحتياطي', backup_desc: 'تصدير واستيراد نسخة كاملة', security: 'الأمان', security_desc: 'إعادة تعيين الرمز وحماية الدخول', firebase_settings: 'إعدادات Firebase', firebase_settings_desc: 'الاتصال والمزامنة ووضع المدير', printer_settings: 'إعدادات الطابعة', printer_settings_desc: 'تجهيز للطباعة التلقائية عند ربط طابعة لاحقًا.', auto_print_after_sale: 'طباعة تلقائية بعد البيع', appearance: 'المظهر', appearance_desc: 'الألوان، الخط، الوضع الداكن', language: 'اللغة', language_desc: 'اختيار اللغة واتجاه الواجهة', dark_mode: 'الوضع الداكن', big_text: 'تكبير الخط',
  about_app_title: 'دليل All Optics', about_app_body: 'تطبيق إداري مرن لإدارة السجلات والمحتوى والتقارير والمزامنة ويمكن تكييفه لأكثر من نوع متجر.', about_sale_title: 'البيع والكاشير', about_sale_body: 'بيع سريع من خلال البحث، سلة بيع ومرتجعات، خصم، فاتورة، ومزامنة مع المخزون.', about_records_title: 'السجلات', about_records_body: 'الزبائن والمخزون في شاشة واحدة مع تبويبات سهلة للوصول.', about_customers_title: 'بيانات الزبائن', about_customers_body: 'يمكن حفظ معلومات الزبون وفحوصات النظر وربطها بالبيع والفواتير.', about_content_title: 'إدارة المحتوى', about_content_body: 'تابع العناصر والخدمات والملاحظات مع البحث والتصفية والوصول السريع من الإدارات.', about_returns_title: 'المرتجعات', about_returns_body: 'يمكن إدخال المرتجع داخل نفس شاشة البيع بقيمة سالبة وإرجاع الكمية للمخزون.',

  cashier_mode: 'وضع الكاشير', cashier_scan_hint: 'امسح الباركود أو اكتب اسم المنتج، يضاف مباشرة وتفرغ الخانة للمنتج التالي.', auto_add_enabled: 'الإضافة التلقائية مفعّلة', sale_mode: 'بيع', return_mode: 'مرتجع', barcode_or_name: 'باركود المنتج / اسم المنتج', items: 'مواد', payment_invoice: 'الدفع والفاتورة', subtotal_before_discount: 'السعر قبل الخصم', discount: 'الخصم', total_after_discount: 'السعر بعد الخصم', print: 'طباعة', quick_products: 'منتجات سريعة', click_product_add: 'اضغط المنتج لإضافته بيعًا، والتحويل إلى مرتجع يكون من زر السالب داخل السلة', manual_add: 'إضافة يدوية', product: 'المنتج', sale_return: 'بيع/مرتجع', price: 'السعر',
  firebase_disabled: 'Firebase غير مفعل؛ املأ .env.local أولًا.', manager_mode: 'وضع المدير', smart_sync: 'المزامنة الذكية', smart_sync_desc: 'تستمع فقط للأقسام المفتوحة أو المحددة، وتحدث العنصر المتغير فقط بدون إعادة تحميل كل البيانات.', sync_now: 'مزامنة الآن', sync_connected: 'متصل', sync_disconnected: 'غير متصل', email: 'البريد', password: 'كلمة المرور', login: 'دخول', logout: 'خروج',
  backup_export: 'تصدير نسخة', backup_import: 'استيراد نسخة', trash: 'سلة المحذوفات', trash_desc: 'استعادة أو حذف العناصر المحذوفة', no_results: 'لا توجد نتائج', search: 'بحث', close: 'إغلاق', yes: 'نعم', no: 'لا', add: 'إضافة', details: 'التفاصيل',

  unlimited_if_empty: 'اتركها فارغة = بلا حدود', customer_info: 'معلومات الزبون', reset_password_email: 'إعادة تعيين الرمز عبر البريد', change_password: 'تغيير الرمز', change_password_desc: 'اكتب الرمز الحالي ثم الرمز الجديد لتبديله مباشرة', current_password: 'الرمز الحالي', new_password: 'الرمز الجديد', confirm_new_password: 'تأكيد الرمز الجديد', compact_view: 'عرض مختصر', colors: 'الألوان', custom_color: 'لون مخصص', apply_custom_color: 'تطبيق اللون المخصص', credit_sales: 'البيع الآجل', net_profit: 'صافي الربح',
};

const en = {
  ...ar,
  app_name: 'All Optics', home: 'Home', records: 'Records', sale: 'Sale', more: 'More', back: 'Back', today_overview: 'Today overview', customers: 'Customers', inventory: 'Inventory', debts: 'Debts', expenses: 'Expenses', quick_add: 'Quick add', add_inventory: 'Add inventory', add_customer: 'Add customer', add_debt: 'Add debt', add_maintenance: 'Add maintenance', app_notes: 'Notes', calculator: 'Calculator', invoices: 'Invoices', general_management: 'General management', alerts: 'Alerts', sales_center: 'Sales and finance', reports: 'Reports', language: 'Language', appearance: 'Appearance', settings_center: 'Appearance and settings', system_center: 'System and security', about: 'About app', global_search: 'Global search', save: 'Save', delete: 'Delete', edit: 'Edit', search: 'Search', no_results: 'No results', saved: 'Saved', restore: 'Restore', restored: 'Restored', delete_permanently: 'Delete permanently', confirm_permanent_delete: 'Confirm permanent delete', deleted_permanently: 'Deleted permanently',
  product_name: 'Product name', type: 'Type', company: 'Company', quantity: 'Quantity', min_quantity: 'Minimum quantity', buy_price: 'Buy price', sell_price: 'Sell price', location: 'Location', barcode: 'Product barcode', save_inventory: 'Save product', product_barcode: 'Product barcode', sale_return_cart: 'Sale and returns cart', empty_cart: 'Cart is empty', optional_customer: 'Optional customer', without_customer: 'No customer', show_customer_details: 'Show customer details', invoice_discount: 'Invoice discount', percent_discount: 'Percent discount %', amount_discount: 'Amount discount', partial_payment: 'Partial payment', add_to_cart: 'Add to cart', complete_sale: 'Complete sale', total: 'Total', paid: 'Paid', remaining: 'Remaining', quantity_not_available: 'Quantity not available', new_sale: 'New sale', notes: 'Notes',
  cashier_mode: 'Cashier mode', cashier_scan_hint: 'Scan a barcode or type a product name; it is added immediately and the field clears for the next item.', auto_add_enabled: 'Auto add is enabled', sale_mode: 'Sale', return_mode: 'Return', barcode_or_name: 'Product barcode / product name', items: 'items', payment_invoice: 'Payment and invoice', subtotal_before_discount: 'Subtotal before discount', discount: 'Discount', total_after_discount: 'Total after discount', print: 'Print', quick_products: 'Quick products', click_product_add: 'Click a product to add it as a sale; use minus in the cart to make it a return', manual_add: 'Manual add', product: 'Product', sale_return: 'Sale/Return', price: 'Price',
  add_inventory: 'Add inventory', add_customer: 'Add customer', customer_summary: 'Customer summary', search_customers: 'Search customers', search_inventory: 'Search inventory', no_customers: 'No customers', no_inventory: 'No inventory', customer_saved: 'Customer saved', save_customer: 'Save customer', birthday: 'Birthday', category: 'Category', phone: 'Phone', address: 'Address', name: 'Name', eye_exam: 'Eye exam', add_exam: 'Add exam', exam_note: 'Exam note', normal: 'Normal', gold: 'Gold', silver: 'Silver', has_debt: 'Has debt', follow_up: 'Follow-up',
};

const ku = {
  ...ar,
  home: 'سەرەکی', records: 'تۆمارەکان', sale: 'فرۆشتن', more: 'زیاتر', today_overview: 'تابلۆی ئەمڕۆ', customers: 'کڕیارەکان', inventory: 'کۆگا', debts: 'قەرزەکان', expenses: 'خەرجییەکان', quick_add: 'زیادکردنی خێرا', add_inventory: 'زیادکردنی کۆگا', add_customer: 'زیادکردنی کڕیار', app_notes: 'تێبینییەکان', calculator: 'ژمێرەر', invoices: 'فاکتورەکان', general_management: 'بەڕێوەبردنی گشتی', sale_return_cart: 'سەبەتەی فرۆشتن و گەڕاندنەوە', empty_cart: 'سەبەتە بەتاڵە', product_barcode: 'بارکۆدی کاڵا', cashier_mode: 'دۆخی کاشێر', sale_mode: 'فرۆشتن', return_mode: 'گەڕاندنەوە', barcode_or_name: 'بارکۆد / ناوی کاڵا', payment_invoice: 'پارەدان و فاکتور', subtotal_before_discount: 'نرخ پێش داشکاندن', discount: 'داشکاندن', total_after_discount: 'نرخ دوای داشکاندن', paid: 'دراوە', remaining: 'ماوە', print: 'چاپ', product: 'کاڵا', quantity: 'بڕ', price: 'نرخ', total: 'کۆی گشتی', language: 'زمان', appearance: 'ڕووکار', save: 'پاشەکەوت', delete: 'سڕینەوە', edit: 'دەستکاری', search: 'گەڕان', notes: 'تێبینی',
};

const fa = {
  ...ar,
  home: 'خانه', records: 'سوابق', sale: 'فروش', more: 'بیشتر', today_overview: 'نمای امروز', customers: 'مشتریان', inventory: 'موجودی', debts: 'بدهی‌ها', expenses: 'هزینه‌ها', quick_add: 'افزودن سریع', add_inventory: 'افزودن موجودی', add_customer: 'افزودن مشتری', app_notes: 'یادداشت‌ها', calculator: 'ماشین حساب', invoices: 'فاکتورها', general_management: 'مدیریت عمومی', sale_return_cart: 'سبد فروش و مرجوعی', empty_cart: 'سبد خالی است', product_barcode: 'بارکد محصول', cashier_mode: 'حالت صندوق', sale_mode: 'فروش', return_mode: 'مرجوعی', barcode_or_name: 'بارکد / نام محصول', payment_invoice: 'پرداخت و فاکتور', subtotal_before_discount: 'مبلغ قبل از تخفیف', discount: 'تخفیف', total_after_discount: 'مبلغ بعد از تخفیف', paid: 'پرداخت‌شده', remaining: 'باقی‌مانده', print: 'چاپ', product: 'محصول', quantity: 'تعداد', price: 'قیمت', total: 'مجموع', language: 'زبان', appearance: 'ظاهر', save: 'ذخیره', delete: 'حذف', edit: 'ویرایش', search: 'جستجو', notes: 'یادداشت‌ها',
};

const turkish = {
  ...en,
  home: 'Ana sayfa', records: 'Kayıtlar', sale: 'Satış', more: 'Diğer', today_overview: 'Bugün', customers: 'Müşteriler', inventory: 'Stok', debts: 'Borçlar', expenses: 'Giderler', quick_add: 'Hızlı ekle', add_inventory: 'Stok ekle', add_customer: 'Müşteri ekle', app_notes: 'Notlar', calculator: 'Hesap makinesi', invoices: 'Faturalar', general_management: 'Genel yönetim', sale_return_cart: 'Satış ve iade sepeti', empty_cart: 'Sepet boş', product_barcode: 'Ürün barkodu', cashier_mode: 'Kasiyer modu', sale_mode: 'Satış', return_mode: 'İade', barcode_or_name: 'Ürün barkodu / adı', payment_invoice: 'Ödeme ve fatura', subtotal_before_discount: 'İndirim öncesi', discount: 'İndirim', total_after_discount: 'İndirim sonrası toplam', paid: 'Ödenen', remaining: 'Kalan', print: 'Yazdır', product: 'Ürün', quantity: 'Miktar', price: 'Fiyat', total: 'Toplam', language: 'Dil', appearance: 'Görünüm', save: 'Kaydet', delete: 'Sil', edit: 'Düzenle', search: 'Ara', notes: 'Notlar',
};

const tk = {
  ...en,
  home: 'Baş sahypa', records: 'Ýazgylar', sale: 'Satuw', more: 'Has köp', today_overview: 'Şu gün', customers: 'Müşderiler', inventory: 'Ammar', debts: 'Bergiler', expenses: 'Çykdajylar', quick_add: 'Çalt goş', add_inventory: 'Ammara goş', add_customer: 'Müşderi goş', app_notes: 'Bellikler', calculator: 'Hasaplaýjy', invoices: 'Hasap-fakturalar', general_management: 'Umumy dolandyryş', sale_return_cart: 'Satuw we gaýtaryş sebedi', empty_cart: 'Sebet boş', product_barcode: 'Haryt barkody', cashier_mode: 'Kassa tertibi', sale_mode: 'Satuw', return_mode: 'Gaýtaryş', barcode_or_name: 'Barkod / haryt ady', payment_invoice: 'Töleg we faktura', subtotal_before_discount: 'Arzanlatmadan öň', discount: 'Arzanlatma', total_after_discount: 'Arzanlatmadan soň', paid: 'Tölenen', remaining: 'Galan', print: 'Çap et', product: 'Haryt', quantity: 'Mukdar', price: 'Baha', total: 'Jemi', language: 'Dil', appearance: 'Görnüş', save: 'Ýatda sakla', delete: 'Poz', edit: 'Üýtget', search: 'Gözle', notes: 'Bellikler',
};

const ru = {
  ...en,
  home: 'Главная', records: 'Записи', sale: 'Продажа', more: 'Ещё', today_overview: 'Обзор дня', customers: 'Клиенты', inventory: 'Склад', debts: 'Долги', expenses: 'Расходы', quick_add: 'Быстрое добавление', add_inventory: 'Добавить товар', add_customer: 'Добавить клиента', app_notes: 'Заметки', calculator: 'Калькулятор', invoices: 'Счета', general_management: 'Общее управление', sale_return_cart: 'Корзина продаж и возвратов', empty_cart: 'Корзина пуста', product_barcode: 'Штрихкод товара', cashier_mode: 'Режим кассира', sale_mode: 'Продажа', return_mode: 'Возврат', barcode_or_name: 'Штрихкод / название товара', payment_invoice: 'Оплата и счет', subtotal_before_discount: 'Сумма до скидки', discount: 'Скидка', total_after_discount: 'Итого после скидки', paid: 'Оплачено', remaining: 'Осталось', print: 'Печать', product: 'Товар', quantity: 'Количество', price: 'Цена', total: 'Итого', language: 'Язык', appearance: 'Внешний вид', save: 'Сохранить', delete: 'Удалить', edit: 'Изменить', search: 'Поиск', notes: 'Заметки',
};

const de = {
  ...en,
  home: 'Start', records: 'Datensätze', sale: 'Verkauf', more: 'Mehr', today_overview: 'Tagesübersicht', customers: 'Kunden', inventory: 'Lager', debts: 'Schulden', expenses: 'Ausgaben', quick_add: 'Schnell hinzufügen', add_inventory: 'Artikel hinzufügen', add_customer: 'Kunden hinzufügen', app_notes: 'Notizen', calculator: 'Rechner', invoices: 'Rechnungen', general_management: 'Allgemeine Verwaltung', sale_return_cart: 'Verkaufs- und Retourenwagen', empty_cart: 'Warenkorb ist leer', product_barcode: 'Produktbarcode', cashier_mode: 'Kassenmodus', sale_mode: 'Verkauf', return_mode: 'Retoure', barcode_or_name: 'Barcode / Produktname', payment_invoice: 'Zahlung und Rechnung', subtotal_before_discount: 'Zwischensumme vor Rabatt', discount: 'Rabatt', total_after_discount: 'Summe nach Rabatt', paid: 'Bezahlt', remaining: 'Restbetrag', print: 'Drucken', product: 'Produkt', quantity: 'Menge', price: 'Preis', total: 'Summe', language: 'Sprache', appearance: 'Darstellung', save: 'Speichern', delete: 'Löschen', edit: 'Bearbeiten', search: 'Suchen', notes: 'Notizen',
};

const hi = {
  ...en,
  home: 'होम', records: 'रिकॉर्ड', sale: 'बिक्री', more: 'अधिक', today_overview: 'आज का सार', customers: 'ग्राहक', inventory: 'स्टॉक', debts: 'बकाया', expenses: 'खर्च', quick_add: 'त्वरित जोड़ें', add_inventory: 'स्टॉक जोड़ें', add_customer: 'ग्राहक जोड़ें', app_notes: 'नोट्स', calculator: 'कैलकुलेटर', invoices: 'इनवॉइस', general_management: 'सामान्य प्रबंधन', sale_return_cart: 'बिक्री और रिटर्न कार्ट', empty_cart: 'कार्ट खाली है', product_barcode: 'उत्पाद बारकोड', cashier_mode: 'कैशियर मोड', sale_mode: 'बिक्री', return_mode: 'रिटर्न', barcode_or_name: 'बारकोड / उत्पाद नाम', payment_invoice: 'भुगतान और इनवॉइस', subtotal_before_discount: 'छूट से पहले राशि', discount: 'छूट', total_after_discount: 'छूट के बाद कुल', paid: 'भुगतान', remaining: 'बाकी', print: 'प्रिंट', product: 'उत्पाद', quantity: 'मात्रा', price: 'मूल्य', total: 'कुल', language: 'भाषा', appearance: 'दिखावट', save: 'सहेजें', delete: 'हटाएँ', edit: 'संपादित करें', search: 'खोज', notes: 'नोट्स',
};

const zh = {
  ...en,
  home: '首页', records: '记录', sale: '销售', more: '更多', today_overview: '今日概览', customers: '客户', inventory: '库存', debts: '欠款', expenses: '费用', quick_add: '快速添加', add_inventory: '添加库存', add_customer: '添加客户', app_notes: '备注', calculator: '计算器', invoices: '发票', general_management: '综合管理', sale_return_cart: '销售与退货购物车', empty_cart: '购物车为空', product_barcode: '产品条码', cashier_mode: '收银模式', sale_mode: '销售', return_mode: '退货', barcode_or_name: '条码 / 产品名称', payment_invoice: '付款与发票', subtotal_before_discount: '折扣前金额', discount: '折扣', total_after_discount: '折扣后总额', paid: '已付', remaining: '剩余', print: '打印', product: '产品', quantity: '数量', price: '价格', total: '总计', language: '语言', appearance: '外观', save: '保存', delete: '删除', edit: '编辑', search: '搜索', notes: '备注',
};

const dictionaries = {
  ar,
  en,
  ku,
  fa,
  tr: turkish,
  tk,
  ru,
  de,
  hi,
  zh,
};

export function tr(lang, key) {
  const dict = dictionaries[lang] || en;
  return dict[key] || en[key] || ar[key] || key;
}

export function dirForLanguage(lang) {
  return (languageOptions.find((item) => item.key === lang) || languageOptions[0]).dir;
}
