<?php
/**
 * Приём заявок с сайта «ГраалЬ» (грааль33.рф)
 *
 * Вызывается из assets/js/app.js со всех страниц сайта.
 * Принимает POST с телом JSON, возвращает JSON.
 *
 * Что делает:
 *   1. Отсекает спам (honeypot-поле «website»).
 *   2. Пишет каждую заявку в leads/leads.jsonl — заявка не теряется,
 *      даже если письмо не ушло. Файл читается через FTP/файловый менеджер
 *      хостинга (каталог leads/ закрыт от показа в браузере).
 *   3. Отправляет письмо на EMAIL_TO.
 *
 * Владельцу не нужно сидеть ни в каком мессенджере: заявки падают
 * на почту Ravrilov.mixail2015@mail.ru + дублируются в лог на хостинге.
 * MAX и VK остаются кнопками на сайте — туда пишут те, кто уже там сидит.
 *
 * Если почта на хостинге не настроена (письма не уходят) — форма на сайте
 * автоматически уходит на запасной адрес FormSubmit, заявка не теряется.
 */

const EMAIL_TO   = 'Ravrilov.mixail2015@mail.ru';
const EMAIL_FROM = 'info@graal33.rf';
const SITE_NAME  = 'Гранитная мастерская «ГраалЬ»';

/* --- Файлы и каталоги --- */
$LEAD_DIR  = __DIR__ . '/leads';
$LEAD_FILE = $LEAD_DIR . '/leads.jsonl';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'method_not_allowed'], JSON_UNESCAPED_UNICODE);
    exit;
}

/* --- Тело запроса --- */
$raw  = file_get_contents('php://input');
$data = json_decode($raw, true);
if (!is_array($data)) {
    $data = [];
    parse_str($raw, $data);
}

/* --- Спам --- */
if (!empty($data['website'])) {
    echo json_encode(['ok' => true, 'spam' => true], JSON_UNESCAPED_UNICODE);
    exit;
}

/* --- Поля --- */
$clean = static function ($v) {
    $v = is_string($v) ? trim($v) : '';
    $v = str_replace(["\r", "\n", "\0"], ' ', $v);
    return function_exists('mb_substr') ? mb_substr($v, 0, 500) : substr($v, 0, 500);
};

$name    = $clean($data['name'] ?? '');
$phone   = $clean($data['phone'] ?? '');
$loc     = $clean($data['location'] ?? '');
$comment = $clean($data['comment'] ?? '');
$product = $clean($data['product'] ?? '');
$page    = $clean($data['page'] ?? '');
$source  = $clean($data['source'] ?? '');
$ref     = $clean($data['referrer'] ?? '');

if ($name === '' || $phone === '') {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'name_or_phone_required'], JSON_UNESCAPED_UNICODE);
    exit;
}

$lead = [
    'date'     => date('c'),
    'name'     => $name,
    'phone'    => $phone,
    'location' => $loc,
    'comment'  => $comment,
    'product'  => $product,
    'page'     => $page,
    'source'   => $source,
    'ref'      => $ref,
    'ip'       => substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45),
];

/* --- 1. Резервный лог: заявка не должна потеряться --- */
$logged = false;
try {
    if (!is_dir($LEAD_DIR)) {
        @mkdir($LEAD_DIR, 0750, true);
    }
    $line = json_encode($lead, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $logged = @file_put_contents($LEAD_FILE, $line . "\n", FILE_APPEND | LOCK_EX) !== false;
} catch (Throwable $e) {
    $logged = false;
}

/* --- 2. Письмо --- */
$subject = 'Заявка с сайта «ГраалЬ» — ' . $name;
$body = "Заявка с сайта «ГраалЬ»\n"
      . "────────────────────────\n"
      . "Имя:        {$name}\n"
      . "Телефон:    {$phone}\n"
      . "Кладбище:   {$loc}\n"
      . "Модель:     {$product}\n"
      . "Комментарий: {$comment}\n"
      . "Страница:   {$page}\n"
      . "Источник:   {$source}\n"
      . "Перешёл с:  {$ref}\n"
      . "Дата:       {$lead['date']}\n"
      . "IP:         {$lead['ip']}\n";

$headers = "From: =?UTF-8?B?" . base64_encode(SITE_NAME) . "?= <" . EMAIL_FROM . ">\r\n"
         . "Reply-To: " . EMAIL_FROM . "\r\n"
         . "Content-Type: text/plain; charset=utf-8\r\n"
         . "X-Mailer: PHP/" . PHP_VERSION;

$sent = @mail(EMAIL_TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers);

/* --- Ответ сайту ---
   ok=false, только если заявка не попала ни в лог, ни в письмо:
   тогда форма на сайте уходит на запасной адрес (FormSubmit). */
echo json_encode([
    'ok'     => ($logged || $sent),
    'logged' => $logged,
    'mail'   => $sent,
], JSON_UNESCAPED_UNICODE);
