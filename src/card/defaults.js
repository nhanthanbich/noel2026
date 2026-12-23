export const DEFAULT_CONFIG = {
  pageTitle: "Merry Christmas — Final Edition",
  recipientPrefix: "GỬI",
  recipient: "cậu",
  title: "Merry Christmas",
  body:
    "Giữa những ngày cuối năm se lạnh, mong cậu luôn có một nơi để trở về, có những người thật lòng để sẻ chia và có thật nhiều lý do để mỉm cười.\n\nChúc cậu một mùa Giáng sinh bình yên, ấm áp. Mong những điều cậu đang ấp ủ sẽ dần thành hiện thực, và năm mới sẽ mang đến nhiều bất ngờ dịu dàng.\n\nCảm ơn vì đã làm cho năm nay có thêm những khoảnh khắc thật đẹp. ✨",
  sign: "Thân mến, ♡",
  button: "Mở món quà nhỏ 🎁",
  wishes: [
    "Mong cậu luôn bình an ♡",
    "Có thật nhiều niềm vui ✨",
    "Luôn được yêu thương",
    "Ước mơ sớm thành hiện thực 🌟",
    "Những ngày dịu dàng hơn",
    "Cười thật nhiều nhé 🎄",
    "Một năm mới rực rỡ",
    "Merry Christmas ♡"
  ],
  photos: [],
  photoCaption: "Một khoảnh khắc thật đẹp",
  photoAltPrefix: "Ảnh kỷ niệm",
  viewerAriaLabel: "Xem ảnh và lời chúc",
  envelopeAriaLabel: "Mở lá thư",
  closeLabel: "Đóng",
  viewerCloseLabel: "Đóng phần xem",
  music: ""
};

export function cloneConfig(config) {
  return JSON.parse(JSON.stringify(config));
}

// Mỗi dòng/đoạn hiển thị trên thiệp, chỉnh sửa độc lập trong Studio.
export const TEXT_FIELDS = [
  { key: "pageTitle", label: "Tiêu đề tab trình duyệt", multiline: false, hint: "Chữ hiển thị trên tab của trình duyệt" },
  { key: "recipientPrefix", label: "Tiền tố người nhận", multiline: false, hint: 'Ví dụ: "GỬI"' },
  { key: "recipient", label: "Tên người nhận", multiline: false, hint: 'Ví dụ: "cậu" hoặc tên người nhận' },
  { key: "title", label: "Tiêu đề thiệp", multiline: false, hint: "Dòng chữ lớn trên lá thư" },
  { key: "body", label: "Nội dung lá thư", multiline: true, hint: "Toàn bộ đoạn thư, hỗ trợ xuống dòng" },
  { key: "sign", label: "Chữ ký", multiline: true, hint: "Dòng ký tên cuối thư" },
  { key: "button", label: "Chữ nút mở quà", multiline: false, hint: 'Nút "Mở món quà nhỏ"' },
  { key: "photoCaption", label: "Caption ảnh", multiline: false, hint: "Dòng chú thích dưới ảnh trong bộ sưu tập" },
  { key: "photoAltPrefix", label: "Mô tả ảnh (alt)", multiline: false, hint: "Mô tả ảnh cho người nghe màn hình" },
  { key: "viewerAriaLabel", label: "Nhãn hộp xem", multiline: false, hint: "Nhãn hộp thoại xem ảnh và lời chúc" },
  { key: "envelopeAriaLabel", label: "Nhãn nút phong bì", multiline: false, hint: "Nhãn nút mở lá thư" },
  { key: "closeLabel", label: "Nhãn nút đóng thư", multiline: false, hint: "Nhãn nút đóng lá thư" },
  { key: "viewerCloseLabel", label: "Nhãn nút đóng hộp xem", multiline: false, hint: "Nhãn nút đóng hộp xem ảnh" },
  { key: "music", label: "Link nhạc (MP3)", multiline: false, hint: "Nhạc chỉ phát sau khi mở thiệp, để trống nếu không dùng" }
];
