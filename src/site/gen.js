// 마이웍스 공개 홈페이지 생성기 — node gen.js <출력 디렉터리>
// 생성 결과(HTML)는 저장소에 그대로 올라간다. 문구를 고칠 때는 이 파일을 고치고 다시 생성한다.
const fs = require("fs");
const path = require("path");
const OUT = process.argv[2] || path.join(__dirname, "dist");
fs.mkdirSync(path.join(OUT, "site", "img"), { recursive: true });

const SITE = "https://myworks.ai.kr";
// 사업자 정보 — 사업자등록증(2024. 12. 5. 발급) 기준. 전자상거래법 제10조에 따라 첫 화면 아래에 표시합니다.
const BIZ = {
  name: "주식회사 블랭크", ceo: "최시준", no: "161-86-03494",
  addr: "서울특별시 강남구 영동대로 602, 6층 제트71 (삼성동)",
  tel: "010-2384-9580", email: "spaceblank0100@gmail.com",
  mailorder: "신고 진행 중", host: "myworks.ai.kr", hosting: "Cloudflare, Inc.",
};
const DATE = "2026. 12. 3.";
// 개인정보처리방침 변경 안내 — 공지한 날과 시행일. 추가되는 부분에는 NEXT 표시를 붙입니다
const PRIVACY_NEXT = { posted: "2026년 11월 20일", from: "2026년 12월 21일" };
const NEXT = `<span class="pv-next">${PRIVACY_NEXT.from} 시행</span>`;
const ISO_DATE = "2026-12-03";
// 검색엔진 소유확인 — 네이버 서치어드바이저(HTML 태그 방식). 구글·Bing은 DNS로 확인해 태그가 필요 없다.
const NAVER_VERIFY = "586c9b2fa411e4a5f8fc39b971e52b7b6e9b4bed";
// IndexNow — 바뀐 주소를 빙·네이버·얀덱스 등에 바로 알리는 열쇠. 같은 이름의 파일(/<열쇠>.txt)을 사이트 맨 위에 둔다.
// .github/workflows/indexnow.yml 이 배포 뒤 바뀐 주소를 이 열쇠로 보낸다.
const INDEXNOW_KEY = "6bca4140da767733f69fef20134c840b";
const { CATS, ARTICLES, FAQ, SVC_FAQ, SVC_SEO, GLOSSARY, HOME_FACTS, COLLAB } = require("./content.js");

// ---------- 공통 데이터 ----------
const SVC = [
  { id: "store", seoTitle: "마이스토어 — 매장·공간대여 운영 관리", seoDesc: "음식점·카페, 소매·무인매장, 미용실·필라테스 같은 예약형 매장, 파티룸·스터디룸 같은 공간대여를 위한 마이웍스 확장판. 예약, 오픈·마감 점검, 일 마감, 근무자 체크리스트, 소모품, 리뷰, 지점별 손익을 한 흐름으로 관리합니다.", name: "마이스토어", color: "#1F7A5A", who: "자영업자 · 점주 · 공간 운영자", one: "매장과 공간을 하루 단위로 굴린다",
    line: "지점 · 예약 · 오픈·마감 점검 · 일 마감 · 근무자 · 소모품 · 리뷰를 한 흐름으로", status: "now",
    now: "음식·카페, 소매·무인매장, 예약형 매장, 공간대여·숙박 네 업종의 예약·점검·일 마감·근무자·소모품·리뷰·손익을 지금 쓸 수 있습니다.", next: "지금은 무료 공개 기간이라 결제 없이 씁니다.",
    cases: ["카페 오픈·마감을 아르바이트에게 맡기고, 그날 매출과 시재는 휴대폰으로 받아 보고 싶다", "미용실·필라테스처럼 담당자별로 시간 예약을 받고 노쇼를 따로 챙긴다", "파티룸·스터디룸 청소를 근무자에게 맡기되 예약자 정보는 보여 주고 싶지 않다"],
    features: [["업종별 시작", "음식·카페, 소매·무인매장, 예약형 매장, 공간대여·숙박 중에서 고르면 점검 항목과 결제수단이 업종에 맞춰 준비된다"], ["예약", "공간 대관은 달력으로, 예약형 매장은 담당자별 시간 예약과 노쇼 기록으로. 채널별 수수료가 자동 계산된다"], ["일 마감", "결제수단별 매출과 시재를 적어 하루를 닫는다. 관리자가 확인하면 잠기고, 손익은 돈 메뉴로 보낼 수 있다"], ["근무자", "오픈·마감 점검과 청소 체크리스트를 휴대폰으로 제출한다. 근무자 화면에는 예약자 이름·연락처·금액이 보이지 않는다"], ["시설·소모품", "고장·오염 신고와 처리 기록, 소모품 남은 수량과 부족 알림"], ["리뷰·문의", "플랫폼 리뷰·문의를 모아 답글을 기록한다. 초안은 클로드에게 부탁할 문장을 복사해 받고, 확정은 사람이 한다"]],
    img: { src: "space-pnl.jpg", alt: "마이스토어 손익 화면 — 지점별 매출, 채널 수수료, 영업이익" },
    with: ["tax", "seller", "people", "marketing"], price: "월 19,000원 · 지점 3개 포함 · 추가 지점 1개당 5,000원" },
  { id: "building", seoTitle: "마이빌딩 — 소규모 건물·임대관리", seoDesc: "소규모 건물주와 임대인을 위한 임대관리 서비스. 호실, 임대차계약 만기 알림, 월세·관리비 수납, 공실, 법정 점검을 달력과 알림으로 챙깁니다. 2027년 1분기 출시 예정.", name: "마이빌딩", color: "#2B4FD6", who: "소규모 건물주 · 임대인 · 상가 운영자", one: "임대차와 건물 관리를 혼자서 챙긴다",
    line: "호실 · 계약 · 수납 · 공실 · 시설 점검 · 정산을 달력과 알림으로", status: "soon",
    now: "", next: "2027년 1분기 출시 예정입니다. 비공개 베타에 먼저 초대합니다.",
    cases: ["2~3층짜리 건물에 상가와 사무실 호실 몇 개를 직접 관리한다", "월세 입금은 통장을 보고 확인하고, 계약 만기는 수첩에 적어 둔다", "소방 점검 보고를 한 번 놓쳐 과태료를 낸 적이 있다"],
    features: [["건물·호실", "건물마다 호실·면적·용도·임차인. 공실은 한눈에"], ["임대차계약", "기간·보증금·월세·관리비·인상 조건. 만기 90/60/30일 전 알림, 갱신요구권 안내"], ["수납", "월세·관리비 고지서 발행, 입금 확인, 미납 알림. 임차인은 확인 링크로 고지서와 영수증을 본다"], ["공실", "공실 → 광고 → 문의 → 계약까지 단계 관리. 중개사 공유 링크"], ["시설·점검", "소방·승강기·전기 등 법정 점검 주기를 달력에 올리고, 수리는 업체에 견적 요청"], ["정산·세금", "공과금 배분, 세금계산서 발행 체크, 임대소득 자료를 마이택스로"]],
    img: null, with: ["tax"], price: "월 19,000원 · 건물 3개·호실 30개 포함 · 추가 호실 10개당 5,000원" },
  { id: "tax", seoTitle: "마이택스 — 1인 사업자 매출·손익·세금 준비", seoDesc: "개인사업자·법인과 3.3% 프리랜서를 위한 세금 준비 확장판. 손익과 현금 흐름, 사업자별 부가세·종합소득세 신고 자료, 홈택스 자료 대조, 세금 달력, 절세 점검을 한곳에서 봅니다. 신고 대리는 하지 않습니다.", name: "마이택스", color: "#6B4ED6", who: "개인·법인 사업자 · 3.3% 프리랜서 · 사업자가 여러 개인 분", one: "숫자와 세금 준비를 평소에 끝내 둔다",
    line: "손익 구조 · 매출·현금 흐름 · KPI · 신고 자료 · 증빙 · 세금 달력 · 절세·지원사업", status: "now",
    now: "돈 메뉴와 마이스토어·마이셀러·거래·마이피플 기록을 모아 손익과 현금 흐름, KPI를 보여 주고, 사업자별 부가세·종합소득세 신고 자료와 세금 달력을 지금 쓸 수 있습니다.", next: "지금은 무료 공개 기간이라 결제 없이 씁니다. 세금 숫자는 모두 참고용 추정이며, 신고는 홈택스나 세무사를 통해 합니다.",
    cases: ["부가세 신고 때마다 영수증과 카드 내역을 맞추느라 이틀을 쓴다", "사업자가 두 개인데 어느 매출이 어느 사업자 것인지 매번 헷갈린다", "이번 달에 얼마 남았는지, 다음 달 세금으로 얼마를 떼어 둬야 하는지 감으로 안다"],
    features: [["손익 구조", "매출·매출원가·수수료·인건비·임차료·마케팅처럼 내 사업에 맞는 항목을 직접 만들고, 돈 기록의 분류를 연결한다"], ["흐름과 KPI", "월별 매출·이익 흐름과 앞으로 60일 현금 흐름. 월·분기·연 단위 목표를 세우고 달성률을 기간별로 본다"], ["신고 자료", "부가세는 홈택스 신고서 칸 그대로, 종합소득세는 과세표준과 세율까지 추정한다. 사업자별로 나누고, 내 계좌 이체·보증금 같은 사업과 무관한 돈은 사유를 남겨 뺀다"], ["홈택스 자료 대조", "홈택스에서 받은 세금계산서·현금영수증·카드 내역 파일을 올리면 돈 기록과 자동으로 맞추고, 빠진 기록은 채운다"], ["세금 달력", "부가세·종합소득세·원천세·4대보험·세금계산서 발급 마감을 내 사업자 유형에 맞게 보여 주고 휴대폰 일정으로 보낸다"], ["절세·지원", "노란우산·장부·사업용 카드·적격증빙 같은 점검표와 예상 효과, 지원사업 정리, 세무사 상담용 요약 복사"]],
    img: { src: "tax.jpg", alt: "마이택스 현황 화면 — 이달 매출·영업이익, 최근 6개월 흐름, 다가오는 세금 일정, KPI" },
    with: ["store", "seller", "people"], price: "월 9,900원 · 사업자 여러 개, 신고 자료, 홈택스 자료 대조, 세금 달력" },
  { id: "people", seoTitle: "마이피플 — 파트너 관리와 아르바이트 근무·급여 관리", seoDesc: "함께 일하는 파트너의 평가·레퍼런스·협업 이력과 명함을 정리하고, 아르바이트·직원·건당 근무자의 근무표, 휴대폰 출퇴근, 시급·주급·월급·건당 급여 계산, 임금명세서 링크까지 한곳에서 관리하는 마이웍스 확장판입니다.", name: "마이피플", color: "#C2410C", who: "외주 파트너와 일하는 프리랜서 · 아르바이트와 직원을 쓰는 사장님", one: "함께 일하는 사람과 근무·급여를 한곳에서 챙긴다",
    line: "파트너 · 레퍼런스 · 명함 · 근무표 · 출퇴근 · 급여 · 임금명세서", status: "now",
    now: "파트너 평가·레퍼런스·협업 이력과 명함, 근무표와 휴대폰 출퇴근, 시급·일급·주급·월급·건당 급여 계산, 임금명세서 링크, 근로계약서 인쇄를 지금 쓸 수 있습니다.", next: "지금은 무료 공개 기간이라 결제 없이 씁니다. 급여 숫자는 기록으로 계산한 참고값이니 지급 전에 한 번 확인하세요.",
    cases: ["외주 디자이너·시공팀과 여러 번 일했는데, 누가 일정을 잘 지켰는지는 기억에만 있다", "아르바이트 근무표는 단톡방에, 출퇴근은 종이에, 급여는 엑셀로 따로 계산한다", "주휴수당과 3.3% 공제를 매달 손으로 계산하다 틀린 적이 있다"],
    features: [["파트너", "연락처마다 별점과 ‘다시 함께할지’, 단가·조건 메모, 협업 이력, 거래 기록을 모아 본다"], ["레퍼런스 체크", "물어볼 질문을 복사해 묻고, 들은 답과 추천도를 그 사람 기록에 남긴다"], ["명함", "명함 사진을 보관하고, 휴대폰에서 복사한 명함 글자를 붙여 넣으면 이름·회사·직함·연락처 칸을 채운다"], ["근무표·출퇴근", "주간 근무표를 칸을 눌러 짜고 지난주를 복사한다. 근무자는 휴대폰으로 출근·퇴근을 찍고, 매장과의 거리도 남는다"], ["급여 계산", "시급·일급·주급·월급·건당. 주 15시간 이상이면 주휴수당, 5인 이상이면 연장·야간 가산, 4대보험·3.3%·일용직 원천징수를 자동으로 뺀다"], ["명세서와 기록", "임금명세서를 링크로 보내면 근무자가 ‘받았습니다’를 누른다. 지급하면 인건비가 돈 메뉴와 마이택스로 간다. 급여 정보는 관리자만 본다"]],
    img: { src: "mypeople.jpg", alt: "마이피플 급여 화면 — 근무자별 지급액, 공제, 실지급액, 명세서 확인 여부" },
    with: ["store", "tax"], price: "" },
  { id: "seller", seoTitle: "마이셀러 — 온라인 셀러 주문·송장·재고·정산 관리", seoDesc: "스마트스토어·쿠팡·자사몰 주문을 한곳에 모으고 송장 일괄 처리, 옵션별 재고, 발주·입고, 반품·교환, 채널별 손익과 정산 대사까지 관리하는 1인 온라인 판매자용 마이웍스 확장판입니다.", name: "마이셀러", color: "#0E8A8A", who: "1인 온라인 판매자 · 부업 셀러 · 소규모 도매", one: "주문·송장·재고·정산을 하루 한 번에 끝낸다",
    line: "채널 · 주문 · 송장 · 재고 · 발주 · 반품·교환 · 문의 · 정산", status: "now",
    now: "주문 엑셀 업로드부터 송장 일괄 처리, 옵션별 재고와 기록, 발주·입고, 반품·교환, 문의, 상품별·채널별 손익과 정산 대사까지 지금 쓸 수 있습니다.", next: "지금은 무료 공개 기간이라 결제 없이 씁니다.",
    cases: ["스마트스토어와 쿠팡 주문을 엑셀로 내려받아 합치고 송장을 하나씩 다시 올린다", "공급처 발주를 카톡으로 하다 보니 수량이 자꾸 엇갈린다", "채널마다 정산이 맞는지 확인할 시간이 없다"],
    features: [["주문 모으기", "채널별 주문 엑셀을 올리면 열을 자동으로 맞춘다. 채널마다 한 번 맞추면 기억한다"], ["송장 일괄 처리", "택배 접수 파일을 받고, 송장이 붙은 파일을 올리면 주문번호로 찾아 한 번에 발송 처리한다. 채널별 송장 등록 파일도 바로 받는다"], ["상품·재고", "옵션 단위 재고와 안전재고 알림. 발송·반품·입고·조정이 모두 기록으로 남는다"], ["발주·입고", "발주서를 확인 링크로 보내면 공급처가 계정 없이 확인하거나 변경을 요청한다. 입고 처리하면 재고에 바로 더해진다"], ["반품·교환", "접수 → 회수 → 처리 완료. 재입고 여부를 고르고, 교환은 재발송 주문이 자동으로 생긴다"], ["발송 담당", "작업자 화면에서 포장·송장·발송 처리. 금액·매입가·정산 정보는 작업자 기기로 가지 않는다"], ["문의·CS", "답변 문구를 저장해 두고 골라 쓴다. 초안이 필요하면 클로드에 붙여 넣을 문장을 복사한다"], ["손익·정산", "채널 수수료·배송비·광고비를 반영한 채널별 손익과 상품별 마진, 정산 예정액과 입금액 대사"]],
    img: { src: "commerce.jpg", alt: "마이셀러 현황 화면 — 발송할 주문, 답할 문의, 재고 부족 상품, 이달 매출" },
    with: ["tax", "store", "marketing"], price: "월 19,000원 · 월 주문 1,000건 포함 · 추가 1,000건당 5,000원" },
  { id: "marketing", seoTitle: "마이마케팅 — 1인 사업자 광고·홍보 성과 관리", seoDesc: "네이버 파워링크·플레이스, 인스타그램·메타 광고, 유튜브, 블로그, 체험단의 광고비·클릭·전환·ROAS를 한 화면에서 보는 1인 사업자 광고 관리 확장판. 고칠 것과 예산 옮길 곳을 숫자로 알려 줍니다.", name: "마이마케팅", color: "#D6336C", who: "광고와 홍보를 직접 챙기는 1인 사업자 · 자영업자 · 온라인 판매자", one: "광고비가 어디로 가고 무엇이 돌아오는지 본다",
    line: "채널 · 캠페인 · 성과 · 콘텐츠 · 키워드 · 최적화 · 부스터", status: "now",
    now: "검색광고·타겟광고·콘텐츠·영상·체험단·메시지를 채널별 캠페인으로 묶어 광고비·클릭·전환·매출을 한 화면에서 보고, 고칠 것과 예산을 옮길 곳을 받아 볼 수 있습니다. 광고 관리자에서 받은 보고서 파일을 올리면 되고, 네이버 검색광고와 메타 광고는 연결해 두면 가져옵니다.", next: "지금은 무료 공개 기간이라 결제 없이 씁니다. 광고 계정의 예산이나 입찰을 대신 바꾸지는 않고, 바꿀 내용을 숫자로 알려 준 뒤 효과를 다시 잽니다. 점검 기준과 손익분기는 참고값입니다.",
    cases: ["네이버와 인스타그램에 달마다 광고비를 쓰는데, 어느 쪽에서 문의가 오는지는 감으로만 안다", "광고 관리자 화면은 매체마다 달라서 숫자를 엑셀에 옮겨 적다가 그만뒀다", "대행사에 맡기기에는 예산이 작고, 혼자 하자니 무엇부터 고쳐야 할지 모르겠다"],
    features: [["채널과 캠페인", "네이버 파워링크·쇼핑검색·플레이스·블로그, 메타 광고, 인스타그램·스레드, 유튜브, 구글, 카카오, 당근, 체험단, 문자·알림톡을 분류와 목표, 예산과 함께 적어 둔다"], ["성과 모으기", "광고 관리자에서 받은 보고서 파일을 올리면 날짜·캠페인·비용·노출·클릭·전환 열을 알아서 맞춘다. 같은 파일을 두 번 올려도 겹치지 않는다. 전화·방문 문의는 직접 적는다"], ["최적화 모드", "클릭률·클릭 단가·전환율·전환당 비용을 보고 캠페인마다 고칠 것과 순서를 짚는다. 채널별 설정 점검표가 어디를 왜 손봐야 하는지 알려 준다"], ["부스터 모드", "목표 전환당 비용에 견줘 예산을 어디서 어디로 얼마나 옮길지, 어느 소재를 끄고 어디에 모을지 숫자로 낸다. 바꾼 뒤에는 앞뒤 기간을 견줘 효과를 보여 준다"], ["콘텐츠 달력", "올릴 글을 달력에 잡고 조회·반응을 남긴다. 업종에 맞는 주제를 고르고, 초안은 클로드에 붙여 넣을 문장을 복사해 받는다. 협찬 글의 표시 규정도 알려 준다"], ["키워드", "쓰는 것·후보·제외로 나눠 모으고 조합기로 늘린다. 네이버 검색광고를 연결하면 연관 키워드와 한 달 검색 수를 찾는다"], ["기획 마법사", "업종·목표·예산을 넣으면 채널 배분과 캠페인, 처음 할 일, 한 달 콘텐츠를 한 번에 만든다. 객단가와 마진율로 손익분기와 목표를 계산한다"], ["돈·업무와 연결", "달마다 광고비를 돈 메뉴에 지출로 보내고, 실행안은 업무보드의 업무로 보낸다. 클로드를 연결하면 성과를 읽고 실행안을 제안한다"]],
    img: { src: "marketing.jpg", alt: "마이마케팅 현황 화면 — 이달 광고비와 전환, 최근 14일 추이, 채널별 성과, 지금 할 일, 목표 대비" },
    with: ["store", "seller", "tax", "creator"], price: "" },
  { id: "creator", seoTitle: "마이크리에이터 — 유튜버·인플루언서 협찬·수익 관리", seoDesc: "유튜버·인스타그래머·블로거를 위한 협찬·수익 관리 확장판. 협찬 건마다 조건·마감·입금을 챙기고, 조건 확인서와 결과 보고서를 링크로 보내며, 미디어킷과 단가 계산, 3.3%·부가세 계산까지 합니다.", name: "마이크리에이터", color: "#65A30D", who: "유튜버 · 인스타그래머 · 블로거 · 스트리머 · 부업으로 콘텐츠를 만드는 분", one: "협찬 문의부터 입금까지 한 줄로 챙긴다",
    line: "채널 · 협찬 · 콘텐츠 · 수익 · 단가·견적 · 미디어킷", status: "now",
    now: "채널별 구독자·조회수 기록, 협찬 건 보드(문의 → 협의 → 계약 → 제작 → 검수 → 게시 → 정산), 조건 확인서와 결과 보고서 링크, 미디어킷과 협찬 문의 접수, 콘텐츠 제작 보드와 달력, 수익 기록, 단가·견적 계산을 지금 쓸 수 있습니다.", next: "지금은 무료 공개 기간이라 결제 없이 씁니다. 유튜브·인스타그램 계정과 직접 연결하지는 않고, 구독자와 조회수는 플랫폼 통계를 보고 달마다 적습니다. 세금 계산과 광고 표기 안내는 참고용입니다.",
    cases: ["협찬 제안이 메일·DM·카톡으로 흩어져 들어와서, 누구와 어디까지 이야기했는지 헷갈린다", "영상은 올렸는데 입금이 됐는지, 3.3%를 떼고 들어온 건지 통장을 뒤져야 안다", "브랜드가 채널 소개서를 달라고 할 때마다 캡처를 모아 새로 만든다"],
    features: [["협찬 건 보드", "들어온 제안을 건마다 적으면 문의 → 협의 → 계약 → 제작 → 검수 → 게시 → 정산으로 흐른다. 초안·게시 마감과 입금 예정일을 챙겨 주고, 걸려 있는 독점 조건을 새 건을 적을 때 알려 준다"], ["조건 확인서", "금액·만들 것·일정·수정 횟수·2차 활용·독점 조건을 정리해 링크로 보낸다. 브랜드 담당자는 가입 없이 확인하거나 수정을 요청하고, 확인한 조건은 날짜와 함께 남는다"], ["미디어킷", "채널 숫자와 대표 콘텐츠, 함께한 브랜드가 담긴 소개 페이지 주소가 생긴다. 프로필에 걸어 두면 브랜드가 그 자리에서 문의를 남기고, 문의는 보드의 ‘문의’ 칸에 들어온다"], ["콘텐츠 제작", "아이디어 → 기획 → 촬영 → 편집 → 검수 → 예약 → 게시를 보드와 달력으로 본다. 편집 외주와 외주비, 올리기 전 점검, 게시 뒤 조회·반응을 한 줄에 남긴다"], ["광고 표기 점검", "돈이나 제품을 받은 콘텐츠에 ‘광고’ 표시를 어디에 어떻게 넣는지 매체별로 알려 주고, 건마다 점검한 기록을 남긴다. 공정거래위원회 심사지침을 간추린 참고용 안내다"], ["수익", "플랫폼 광고수익, 협찬, 제휴 수수료, 후원, 판매를 출처별로 모은다. 해외 수익은 외화와 환율로 적고, 3.3% 원천징수와 부가세를 계산해 실제 입금액을 보여 준다. 달마다 돈 메뉴로 보내면 마이택스로 이어진다"], ["단가와 견적", "마친 협찬의 금액과 결과 조회수로 내가 실제로 받은 조회당 단가를 계산한다. 단가표나 예상 조회수에 2차 활용·독점·급한 일정을 더해 견적을 내고 문구를 복사한다"], ["결과 보고서와 클로드", "게시 주소와 조회·좋아요·댓글이 담긴 보고서를 링크로 보낸다. 금액은 나가지 않는다. 클로드를 연결하면 진행 중인 협찬과 챙길 것을 읽고, 콘텐츠 아이디어와 협찬 건을 제안한다"]],
    img: { src: "creator.jpg", alt: "마이크리에이터 요약 화면 — 이달 수익과 받을 돈, 진행 중인 협찬, 챙길 것, 이레 안 일정, 최근 6개월 수익" },
    with: ["tax", "people", "marketing"], price: "" },
  { id: "edu", seoTitle: "마이에듀 — 학원·교습소·과외 출결·수강료 관리", seoDesc: "학원·교습소·공부방·과외·레슨을 위한 마이웍스 확장판. 반과 시간표, 출석 체크와 진도·과제, 월 수강료와 회차권, 납부 확인을 한 장부로 챙기고, 보호자에게는 링크 하나로 시간표·출결·수강료·영수증을 보여 줍니다.", name: "마이에듀", color: "#B45309", who: "학원 · 교습소 · 공부방 · 과외 · 음악·미술 레슨 · 성인 클래스를 운영하는 분", one: "출결과 수강료를 한 장부로, 보호자에게는 링크 하나로",
    line: "오늘 수업 · 수강생 · 반·시간표 · 수강료 · 기록·리포트 · 상담 · 운영 점검", status: "now",
    now: "반·시간표와 출석 체크, 진도·과제 기록, 월 수강료 청구서와 회차권, 납부 확인과 반환 계산, 보호자 페이지, 월간 학습 리포트, 상담 문의, 운영 점검을 지금 쓸 수 있습니다.", next: "지금은 무료 공개 기간이라 결제 없이 씁니다. 카드 결제를 대신 받아 주지는 않고, 입금 계좌나 쓰고 있는 결제 링크를 안내한 뒤 받으면 ‘납부 확인’을 누릅니다. 운영 점검과 반환 계산은 참고용입니다.",
    cases: ["출석부는 종이에, 수강료는 엑셀에, 학부모 연락은 카톡에 따로 적다 보니 월말마다 맞춰 보느라 하루가 간다", "회차권 레슨생이 몇 번 남았는지 물어볼 때마다 달력을 넘겨 센다", "수강료를 냈는지 통장과 명단을 대조하고, 안 낸 집에는 문자를 한 통씩 보낸다"],
    features: [["오늘 수업과 출석 체크", "시간표에 맞춰 오늘 수업이 뜨고, 누르면 그 반 명단이 나온다. ‘나머지 모두 출석’을 누른 뒤 결석·지각만 고르면 끝난다. 진도와 과제를 같은 창에서 적으면 보호자 페이지에도 보인다"], ["강사 화면", "강사를 현장 근무자로 초대하면 휴대폰에서 자기가 맡은 반의 출석과 진도만 적는다. 수강료와 연락처는 보이지 않는다"], ["월 수강료와 회차권", "청구일에 다니는 학생마다 초안을 만들어 두고, 확인한 뒤 확정한다. 그달 중간에 시작한 학생은 수업 횟수만큼 계산하고, 할인은 학생마다 정해 둔다. 회차권은 출석할 때마다 한 회씩 줄고, 적게 남으면 알려 준다"], ["납부 확인과 돈 연결", "‘납부 확인’을 누르면 돈 메뉴에 수입으로 들어가 마이택스로 이어진다. 10만 원 이상을 계좌이체로 받았는데 현금영수증 발급을 표시하지 않은 건은 따로 짚어 준다. 그만둔 학생은 반환 기준대로 돌려줄 금액을 계산한다"], ["보호자 페이지", "학생마다 링크 하나. 보호자는 가입 없이 시간표·출결·진도·과제·수강료·영수증·남은 회차를 보고, 결석을 미리 알리거나 수강료를 보냈다고 알린다. 연락처와 상담 기록은 나가지 않는다"], ["문자 안내", "솔라피 계정을 연결하면 결석·지각 안내, 수강료 안내, 보호자 페이지 주소를 바로 보낸다. 자동 안내를 켜 두면 납부 기한 전과 지난 뒤에 한 번씩 알린다"], ["리포트와 상담", "그달 출결·진도·메모로 월간 학습 리포트 초안을 만들고, 고친 뒤 보호자 페이지에 공개한다. 상담 문의는 새 문의 → 상담 → 체험 수업 → 등록으로 이어서 챙긴다"], ["운영 점검", "교습비 게시, 영수증과 현금영수증, 반환 기준, 만 14세 미만 보호자 동의, 강사 범죄경력 조회, 보험, 교습 시간처럼 운영자가 챙길 것을 간추리고, 기록으로 알 수 있는 것은 저절로 표시한다"]],
    img: { src: "edu.jpg", alt: "마이에듀 오늘 화면 — 다니는 학생과 이달 수납률, 오늘 수업과 출석 체크, 챙길 것, 보호자가 남긴 글" },
    with: ["tax", "people", "marketing"], price: "" },
];
const byId = Object.fromEntries(SVC.map((s) => [s.id, s]));

const PRICING = {
  basic: { name: "베이직", price: 0, note: "기본 기능 전부. 브랜드 2개, 유료 좌석 2명, 무료 게스트 5명, 확인 링크 월 30건, AI 읽기 토큰 1개" },
  pro: { name: "프로", price: 12000, year: 9900, note: "브랜드 제한 없음, 유료 좌석 5명 포함, 무료 게스트 20명, 확인 링크 무제한, AI 읽기·쓰기 토큰, 알림톡 월 100건 포함" },
  svc: { store: 19000, building: 19000, tax: 9900, seller: 19000 },
  seat: 4900, bundleDiscount: 0.1, all: 49000, allYear: 39900,
};

// ---------- 공통 조각 ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const won = (n) => n.toLocaleString("ko-KR") + "원";

// 이미지 크기 — width·height를 붙여 그림이 늦게 떠도 글이 밀리지 않게 한다(CLS)
function imgSize(file) {
  try {
    const b = fs.readFileSync(path.join(OUT, "site", "img", file));
    if (b[0] === 0x89 && b[1] === 0x50) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xFF) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      const len = b.readUInt16BE(i + 2);
      if ([0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + len;
    }
  } catch (e) {}
  return null;
}
const imgDim = (file) => { const d = imgSize(file); return d ? ` width="${d[0]}" height="${d[1]}"` : ""; };

// 페이지마다 공유 이미지(1200×630) — src/site/og.mjs 가 site/img/og/<열쇠>.png 로 만든다. 없으면 공통 이미지를 쓴다.
const ogKey = (urlPath) => urlPath === "/" ? "home" : urlPath.replace(/^\/|\/$/g, "").replace(/\//g, "-");
const ogImage = (urlPath) => fs.existsSync(path.join(OUT, "site", "img", "og", ogKey(urlPath) + ".png")) ? `/site/img/og/${ogKey(urlPath)}.png` : null;
const OG_LIST = [];

// 구조화 데이터(JSON-LD)
const ld = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
const ORG_ID = SITE + "/#organization";
const ORG_LD = {
  "@type": "Organization", "@id": ORG_ID, name: "마이웍스", legalName: BIZ.name, alternateName: ["MyWorks", "㈜블랭크"], url: SITE + "/",
  logo: { "@type": "ImageObject", url: SITE + "/site/img/icon-512.png", width: 512, height: 512 },
  email: BIZ.email, telephone: "+82-" + BIZ.tel.replace(/^0/, ""),
  address: { "@type": "PostalAddress", addressCountry: "KR", addressRegion: "서울특별시", addressLocality: "강남구", streetAddress: "영동대로 602, 6층 제트71" },
  founder: { "@type": "Person", name: BIZ.ceo, jobTitle: "대표" },
  description: "마이웍스(MyWorks)를 만들고 운영하는 회사. 10년 넘게 340개가 넘는 공간을 기획·운영하며 쓰던 방식을 1인 사업자·프리랜서·소규모 팀용 업무관리 서비스로 만들었다.",
  areaServed: { "@type": "Country", name: "대한민국" },
  knowsAbout: ["1인 사업자 업무관리", "프리랜서 견적·청구 관리", "공간대여·파티룸 운영", "무인매장 운영", "소상공인 세금 준비", "아르바이트 근무·급여 관리", "온라인 셀러 주문·재고 관리", "학원 출결·수강료 관리", "크리에이터 협찬 관리", "작은 가게 광고 성과 관리"],
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: BIZ.email, telephone: "+82-" + BIZ.tel.replace(/^0/, ""), availableLanguage: ["ko"] },
};
const SITE_LD = { "@type": "WebSite", "@id": SITE + "/#website", name: "마이웍스", alternateName: ["MyWorks", "마이웍스 업무관리"], url: SITE + "/", inLanguage: "ko-KR", publisher: { "@id": ORG_ID } };
const APP_LD = {
  "@type": "SoftwareApplication", "@id": SITE + "/#app", name: "마이웍스", alternateName: ["MyWorks", "마이웍스 업무관리"],
  applicationCategory: "BusinessApplication", applicationSubCategory: "업무관리", operatingSystem: "Web (PC·휴대폰 브라우저)",
  description: "1인 사업자·프리랜서·소규모 팀을 위한 업무관리 플랫폼. 오늘 결정할 것, 일, 거래(견적·납품·청구), 돈, 사람을 한곳에서 관리하고, 매장·온라인 판매·세금·근무·광고·크리에이터·학원 업무는 확장판으로 켭니다.",
  url: SITE + "/", inLanguage: "ko-KR", publisher: { "@id": ORG_ID }, isAccessibleForFree: true,
  featureList: ["오늘 결정할 것", "프로젝트·업무보드", "검수 요청과 승인", "견적·납품·청구와 확인 링크", "진행 상황 공유 링크", "수입·지출과 월 손익", "역할별 초대와 데이터 범위", "의견과 알림함", "문자·알림톡 발송", "빠른 입력·찾기", "AI 접속(MCP)", "전체 백업"],
  screenshot: [SITE + "/site/img/today-desktop.jpg", SITE + "/site/img/board.jpg"],
  audience: { "@type": "BusinessAudience", audienceType: "1인 사업자, 프리랜서, 소규모 팀" },
  offers: { "@type": "Offer", price: "0", priceCurrency: "KRW", description: "무료 공개 기간 — 기본 기능과 확장판 모두 무료" },
};
// 확장판마다 — 상위 앱(마이웍스)의 일부인 소프트웨어로 적는다
const svcAppLd = (s) => ({
  "@type": "SoftwareApplication", "@id": `${SITE}/${s.id}#app`, name: s.name, alternateName: `마이웍스 ${s.name}`,
  applicationCategory: "BusinessApplication", applicationSubCategory: s.seoTitle.split(" — ")[1] || "", operatingSystem: "Web (PC·휴대폰 브라우저)",
  url: `${SITE}/${s.id}`, description: (SVC_SEO[s.id] && SVC_SEO[s.id].a) || s.seoDesc, inLanguage: "ko-KR",
  isPartOf: { "@id": SITE + "/#app" }, publisher: { "@id": ORG_ID },
  featureList: s.features.map((f) => f[0]), audience: { "@type": "BusinessAudience", audienceType: s.who },
  ...(s.img ? { screenshot: SITE + "/site/img/" + s.img.src } : {}),
  ...(s.status === "soon" ? {} : { isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "KRW", description: "무료 공개 기간 동안 무료" } }),
});
const crumbsLd = (items) => ({ "@type": "BreadcrumbList", itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + url })) });
const graph = (...nodes) => ld({ "@context": "https://schema.org", "@graph": nodes });

function head(title, desc, extra = "", opt = {}) {
  const img = SITE + (opt.image || "/site/img/og.png");
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${opt.noindex ? "noindex,follow" : "index,follow,max-image-preview:large,max-snippet:-1"}">
<meta name="naver-site-verification" content="${NAVER_VERIFY}">
<meta property="og:site_name" content="마이웍스">
<meta property="og:locale" content="ko_KR">
<meta property="og:type" content="${opt.type || "website"}">
<meta property="og:title" content="${esc(opt.ogTitle || title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(opt.ogTitle || title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(opt.ogTitle || title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${img}">
<meta name="theme-color" content="#FF4712">
<meta name="format-detection" content="telephone=no">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/svg+xml" href="/site/img/icon.svg">
<link rel="apple-touch-icon" href="/site/img/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="마이웍스 블로그" href="/rss.xml">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/site/site.css">
${extra}
</head>
<body>
<a class="skip" href="#main">본문으로 건너뛰기</a>`;
}

function header(active = "") {
  const a = (k) => (active === k ? ' class="on"' : "");
  return `
<header class="top">
  <div class="wrap">
    <a class="logo" href="/" aria-label="마이웍스 홈"><span class="mark"></span>마이웍스</a>
    <button type="button" class="nav-btn" aria-label="메뉴 열기" aria-expanded="false" aria-controls="site-nav"><span></span><span></span><span></span></button>
    <nav class="nav" id="site-nav">
      <div class="nav-group"><button type="button" class="nav-label" aria-expanded="false" aria-haspopup="true">서비스 <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>
        <div class="menu">
          <a href="/features"${a("features")}><i class="dot" style="background:#FF4712"></i>기본 기능</a>
          <a href="/store"${a("store")}><i class="dot" style="background:#1F7A5A"></i>마이스토어</a>
          <a href="/building"${a("building")}><i class="dot" style="background:#2B4FD6"></i>마이빌딩</a>
          <a href="/tax"${a("tax")}><i class="dot" style="background:#6B4ED6"></i>마이택스</a>
          <a href="/seller"${a("seller")}><i class="dot" style="background:#0E8A8A"></i>마이셀러</a>
          <a href="/people"${a("people")}><i class="dot" style="background:#C2410C"></i>마이피플</a>
          <a href="/marketing"${a("marketing")}><i class="dot" style="background:#D6336C"></i>마이마케팅</a>
          <a href="/creator"${a("creator")}><i class="dot" style="background:#65A30D"></i>마이크리에이터</a>
          <a href="/edu"${a("edu")}><i class="dot" style="background:#B45309"></i>마이에듀</a>
        </div>
      </div>
      <a href="/collaboration"${a("collab")}>함께 일하기</a>
      <a href="/pricing"${a("pricing")}>가격</a>
      <a href="/blog/"${a("blog")}>블로그</a>
      <a href="/guide"${a("guide")}>가이드</a>
      <a href="/faq"${a("faq")}>자주 묻는 질문</a>
      <a href="/app/" class="login">로그인</a>
      <a href="/start" class="btn primary small">시작하기</a>
    </nav>
  </div>
</header>`;
}

function footer() {
  return `
<footer class="foot">
  <div class="wrap">
    <div class="foot-grid">
      <div>
        <div class="logo small"><span class="mark"></span>마이웍스</div>
        <p class="muted">혼자 시작한 일을 함께 끝내는 일터.<br>㈜블랭크가 만들고 직접 씁니다.</p>
      </div>
      <div>
        <b>서비스</b>
        <a href="/features">기본 기능</a><a href="/collaboration">함께 일하기</a><a href="/store">마이스토어</a><a href="/building">마이빌딩</a><a href="/tax">마이택스</a><a href="/seller">마이셀러</a><a href="/people">마이피플</a><a href="/marketing">마이마케팅</a><a href="/creator">마이크리에이터</a><a href="/edu">마이에듀</a><a href="/pricing">가격</a>
      </div>
      <div>
        <b>안내</b>
        <a href="/start">시작하기</a><a href="/guide">가이드</a><a href="/faq">자주 묻는 질문</a><a href="/blog/">블로그</a><a href="/glossary">용어 사전</a><a href="/notice">공지</a>
      </div>
      <div>
        <b>회사</b>
        <a href="/about">회사 소개</a>
        <span>㈜블랭크 · 대표 최시준</span>
        <a href="mailto:${BIZ.email}">${BIZ.email}</a>
        <a href="tel:${BIZ.tel.replace(/-/g, "")}">${BIZ.tel}</a>
        <a href="/terms">이용약관</a><a href="/privacy"><b class="em">개인정보처리방침</b></a>
      </div>
    </div>
<div role="navigation" aria-label="패밀리 사이트" data-fam8 style="grid-column:1/-1;width:100%;margin:26px 0 0;padding:18px 0 4px;border-top:1px solid rgba(128,128,128,.32);font-size:13px;line-height:1.55;text-align:left"><p style="margin:0 0 8px;font-size:13px;font-weight:700">패밀리 사이트</p><dl style="margin:0;padding:0;display:grid;gap:6px"><div style="display:flex;flex-wrap:wrap;gap:2px 14px;align-items:baseline"><dt style="margin:0;font-weight:600;opacity:.72;min-width:6.2em">사업자</dt><dd style="margin:0;padding:0;display:flex;flex-wrap:wrap;gap:2px 16px"><a href="https://passionstore.kr/" target="_blank" rel="noopener" title="회비 없는 사업자 모임" style="color:inherit;text-decoration:none;display:inline-block;padding:3px 0">열정상회 <span style="opacity:.62;font-weight:400">회비 없는 사업자 모임</span></a><a href="https://mychallenge.kr/" target="_blank" rel="noopener" title="사이드프로젝트 커뮤니티" style="color:inherit;text-decoration:none;display:inline-block;padding:3px 0">마이챌린지 <span style="opacity:.62;font-weight:400">사이드프로젝트 커뮤니티</span></a><a href="https://factanddo.com/" target="_blank" rel="noopener" title="부업 강의 검증" style="color:inherit;text-decoration:none;display:inline-block;padding:3px 0">팩트앤두 <span style="opacity:.62;font-weight:400">부업 강의 검증</span></a><a href="https://blankpartners.kr/" target="_blank" rel="noopener" title="사업 파트너 모집" style="color:inherit;text-decoration:none;display:inline-block;padding:3px 0">블랭크 파트너스 <span style="opacity:.62;font-weight:400">사업 파트너 모집</span></a></dd></div></dl></div>
    <dl class="biz">
      <div><dt>상호</dt><dd>${BIZ.name}</dd></div>
      <div><dt>대표</dt><dd>${BIZ.ceo}</dd></div>
      <div><dt>사업자등록번호</dt><dd>${BIZ.no}</dd></div>
      <div><dt>통신판매업 신고</dt><dd>${BIZ.mailorder}</dd></div>
      <div class="wide"><dt>주소</dt><dd>${BIZ.addr}</dd></div>
      <div><dt>전화</dt><dd>${BIZ.tel}</dd></div>
      <div><dt>이메일</dt><dd>${BIZ.email}</dd></div>
      <div><dt>개인정보 보호책임자</dt><dd>${BIZ.ceo}</dd></div>
      <div><dt>호스팅 제공</dt><dd>${BIZ.hosting}</dd></div>
    </dl>
    <div class="foot-bottom muted">
      <span>© ${new Date().getFullYear()} ㈜블랭크. 마이웍스는 Cloudflare 위에서 동작합니다.</span>
      <span>최근 갱신 ${DATE}</span>
    </div>
  </div>
</footer>
<script src="/site/site.js" defer></script>
<script defer src="https://choisijun.com/k1.js" integrity="sha384-E7Xl7wiU1vNu5AUY41kJB1uV52L+UEvqwYRzRj4zdaBGAeyRfCll926ETRo39Jm6" crossorigin="anonymous"></script>
</body>
</html>`;
}

// 검색엔진용: 페이지마다 대표 주소(canonical)를 붙이고, 만든 페이지 목록으로 sitemap.xml을 만든다.
const PAGES = [];
const urlOf = (file) => file === "index.html" ? "/" : /\/index\.html$/.test(file) ? "/" + file.replace(/index\.html$/, "") : "/" + file.replace(/\.html$/, "");
// crumbs: [[이름, 주소], …] — 화면 위 경로와 구조화 데이터에 함께 쓴다(홈은 자동으로 붙는다)
const faqQ = q => { for (const [, list] of FAQ) for (const x of list) if (x[0] === q) return x; throw new Error("FAQ 없음: " + q); };
function page({ file, title, desc, active, body, extra = "", lastmod = ISO_DATE, crumbs = null, ldNodes = [], type, ogTitle, noindex = false, priority, images = [], og = {} }) {
  const urlPath = urlOf(file);
  const image = ogImage(urlPath);
  if (!noindex) {
    PAGES.push({ url: urlPath, lastmod, priority: priority || (urlPath === "/" ? "1.0" : /^\/blog\/./.test(urlPath) ? "0.7" : "0.8"), images: [...(image ? [image] : []), ...images.map((f) => "/site/img/" + f)] });
    OG_LIST.push({ key: ogKey(urlPath), title: og.title || ogTitle || title.replace(/ \| 마이웍스.*$| — 마이웍스$/, ""), kicker: og.kicker || "마이웍스", color: og.color || "#FF4712", sub: og.sub || "" });
  }
  const nodes = [...ldNodes];
  if (crumbs) nodes.push(crumbsLd([["홈", "/"], ...crumbs]));
  extra = `<link rel="canonical" href="${SITE}${urlPath}">\n<meta property="og:url" content="${SITE}${urlPath}">` + (nodes.length ? "\n" + graph(...nodes) : "") + (extra ? "\n" + extra : "");
  const html = head(title, desc, extra, { type, ogTitle, noindex, image }) + header(active) + `\n<main id="main">${body}\n</main>` + footer();
  fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
  fs.writeFileSync(path.join(OUT, file), html);
  console.log("written", file, html.length);
}
const crumbNav = (items) => `<nav class="crumbs" aria-label="현재 위치"><a href="/">홈</a>${items.map(([n, u], i) => i === items.length - 1 ? `<span aria-current="page">${esc(n)}</span>` : `<a href="${u}">${esc(n)}</a>`).join("")}</nav>`;

const svcCard = (s, full = false) => `
<a class="svc-card" href="/${s.id}">
  <div class="svc-head"><i class="dot" style="background:${s.color}"></i><b>${s.name}</b>${statusChip(s)}</div>
  <p class="svc-one">${esc(s.one)}</p>
  <p class="muted small">${esc(s.who)}</p>
  ${full ? `<p class="svc-line">${esc(s.line)}</p>` : ""}
  <span class="more">자세히 →</span>
</a>`;
const statusChip = (s) => s.status === "now" ? '<span class="chip ok">사용 가능</span>' : s.status === "part" ? '<span class="chip ok">일부 사용 가능</span>' : '<span class="chip soon">2027년 1분기</span>';

// ---------- 블로그 공통 ----------
const fmtDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${y}. ${m}. ${d}.`; };
const plain = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const readMin = (html) => Math.max(2, Math.round(plain(html).length / 550));
const postCard = (a) => `
<a class="post-card" href="/blog/${a.slug}" data-cat="${a.cat}">
  <span class="post-cat">${esc(CATS[a.cat])}</span>
  <b>${esc(a.title)}</b>
  <p>${esc(a.desc)}</p>
  <span class="post-meta"><time datetime="${a.date}">${fmtDate(a.date)}</time> · 읽는 시간 ${readMin(a.body)}분</span>
</a>`;
const postsFor = (id, n = 3) => ARTICLES.filter((a) => a.svc.includes(id)).slice(0, n);
const relatedPosts = (id, title = "함께 읽으면 좋은 글", n = 3) => {
  const list = postsFor(id, n);
  return list.length ? `
<section class="sec">
  <div class="wrap">
    <h2>${title}</h2>
    <div class="post-grid">${list.map(postCard).join("")}</div>
    <a class="text-link" href="/blog/">블로그 전체 보기 →</a>
  </div>
</section>` : "";
};
const faqHtml = (items) => `<div class="faq">${items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
const faqLd = (items) => ({ "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });

// ---------- 홈 ----------
const redirectScript = `<script>
(function(){try{
  var h=location.hash||"";
  if(/^#(\\/link\\/|join=|\\/)/.test(h)){location.replace("/app/"+h);return;}
  if(!/[?&]site=1/.test(location.search)&&(localStorage.getItem("mw_token_v1")||localStorage.getItem("mw_session_v1"))){location.replace("/app/");}
}catch(e){}})();
</script>`;

// ---------- 함께 일하기 조각 (첫 화면 · /collaboration 이 같이 쓴다) ----------
const ACTOR = { me: "나", client: "고객", partner: "파트너", both: "나 · 고객" };
const flowHtml = () => `<ol class="flow">${COLLAB.flow.map(([w, t, d]) => `<li class="a-${w}"><span class="actor">${ACTOR[w]}</span><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ol>`;
const PHONES = [
  ["link-approve.jpg", "고객", "견적 확인 링크", "가입 없이 열어 승인하거나 수정을 요청합니다", "고객이 휴대폰으로 여는 견적 확인 링크 — 항목과 합계, ‘견적을 승인합니다’와 ‘수정을 요청합니다’ 버튼 (예시 데이터)"],
  ["review-request.jpg", "외주 파트너", "검수 요청", "결과물 링크와 메모를 붙여 보냅니다", "협력사 휴대폰의 검수 요청 창 — 납품물 링크와 요청 메모를 적고 ‘검수 요청 보내기’ (예시 데이터)"],
  ["share-progress.jpg", "고객", "진행 상황 공유", "진행률과 업무 목록만 보입니다", "로그인 없이 보는 진행 상황 공유 페이지 — 진행률과 진행 중·검토 중·할 일·완료 업무 (예시 데이터)"],
];
const phonesHtml = () => `<div class="phones">${PHONES.map(([f, who, t, d, alt]) => `<figure><img class="shot phone-shot" src="/site/img/${f}" alt="${esc(alt)}"${imgDim(f)} loading="lazy"><figcaption><span class="who-tag">${esc(who)}</span><b>${esc(t)}</b>${esc(d)}</figcaption></figure>`).join("")}</div>`;
const rolesHtml = () => `<div class="role-grid">${COLLAB.roles.map((r) => `<div class="role"><div class="role-h"><b>${esc(r.name)}</b><span>${esc(r.who)}</span></div><dl><div><dt>들어오는 법</dt><dd>${esc(r.how)}</dd></div><div><dt>보는 것</dt><dd>${esc(r.sees)}</dd></div><div class="no"><dt>${r.notLabel || "가지 않는 것"}</dt><dd>${esc(r.not)}</dd></div></dl></div>`).join("")}</div>`;
const tabsHtml = () => `<div class="tabs" data-tabs>
      <div class="tab-list" role="tablist" aria-label="하는 일">${COLLAB.uses.map((u, i) => `<button type="button" class="tab${i ? "" : " on"}" role="tab" id="tab-${u.id}" aria-controls="panel-${u.id}" aria-selected="${i ? "false" : "true"}"${i ? ' tabindex="-1"' : ""}>${esc(u.name)}</button>`).join("")}</div>
      ${COLLAB.uses.map((u, i) => `<div class="tab-panel${i ? "" : " on"}" role="tabpanel" id="panel-${u.id}" aria-labelledby="tab-${u.id}" tabindex="0">
        <div class="tp-text"><h3>${esc(u.name)}</h3><p>${esc(u.text)}</p><div class="pills">${u.links.map(([n, h]) => `<a class="pill" href="${h}">${esc(n)} →</a>`).join("")}</div></div>
        <div class="tp-side"><b>함께하는 사람</b><ul class="with">${u.with.map((w) => `<li>${esc(w)}</li>`).join("")}</ul><b>일의 흐름</b><ol class="line">${u.line.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>
      </div>`).join("")}
    </div>`;
const trustHtml = () => `<div class="trust-grid">${COLLAB.trust.map(([t, d]) => `<div><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join("")}</div>`;
const startHtml = () => `<ol class="steps">${COLLAB.start.map(([t, d]) => `<li><div><b>${esc(t)}</b><p>${esc(d)}</p></div></li>`).join("")}</ol>`;
const HOME_FAQ = ["마이웍스는 누가 만들었나요?", "고객이나 거래처도 가입해야 하나요?", "외주 파트너에게 금액이나 고객 연락처가 보이나요?", "슬랙이나 카카오톡과 같이 써도 되나요?", "운영자가 우리 회사 업무 내용을 볼 수 있나요?", "무료로 쓸 수 있나요?"].map(faqQ);

page({
  file: "index.html", active: "home",
  title: "마이웍스 — 1인 사업자·프리랜서·소규모 팀을 위한 업무관리 플랫폼",
  ogTitle: "마이웍스 — 혼자 시작한 일을 함께 끝내는 일터",
  desc: "오늘 결정할 것, 일, 거래, 돈, 사람을 한곳에서 관리하는 업무관리 서비스. 외주 파트너·직원·근무자는 역할에 맞게 초대하고, 고객은 가입 없이 링크로 견적을 승인합니다. 기본 기능 무료.",
  extra: redirectScript,
  ldNodes: [ORG_LD, SITE_LD, APP_LD, faqLd(HOME_FAQ)],
  images: ["today-desktop.jpg", "today-mobile.jpg", "link-approve.jpg", "review-request.jpg", "share-progress.jpg", "invite.jpg", "inbox.jpg"],
  og: { title: "혼자 시작한 일을 함께 끝내는 일터", kicker: "1인 사업자 · 프리랜서 · 소규모 팀 업무관리", sub: "오늘 결정할 것 · 일 · 거래 · 돈 · 사람" },
  body: `
<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-text">
      <p class="kicker">1인 사업자 · 프리랜서 · 소규모 팀을 위한 업무관리 플랫폼</p>
      <h1>혼자 시작한 일을<br>함께 끝내는 일터.</h1>
      <p class="lead">오늘 결정할 것, 일, 거래, 돈, 사람을 한 화면에 모았습니다. 직원과 외주 파트너는 역할에 맞게 초대하고, 고객은 가입 없이 링크 하나로 승인합니다. 누가 무엇을 볼지는 역할이 정합니다.</p>
      <div class="cta">
        <a class="btn primary" href="/start">무료로 시작하기</a>
        <a class="btn" href="/collaboration">함께 일하는 방식 보기</a>
      </div>
      <p class="muted small">카드 등록 없이 가입하면 바로 열립니다. 지금은 무료 공개 기간이라 기본 기능과 확장판을 모두 무료로 씁니다.</p>
    </div>
    <div class="hero-shots">
      <img class="shot desk" src="/site/img/today-desktop.jpg" alt="마이웍스 홈 화면 — ‘오늘 결정할 것’에 AI 제안, 외주 파트너의 검수 요청, 고객의 견적 수정 요청, 입금 기한 지난 청구서가 모여 있고 승인·보완·견적 고치기·입금 확인 버튼이 붙어 있다 (예시 데이터)" width="1280" height="800" loading="eager" fetchpriority="high">
      <img class="shot phone" src="/site/img/today-mobile.jpg" alt="같은 홈 화면을 휴대폰으로 본 모습" width="513" height="760" loading="eager">
    </div>
  </div>
</section>

<section class="sec tight facts-sec" aria-labelledby="facts-h">
  <div class="wrap">
    <h2 id="facts-h" class="facts-h">마이웍스 한눈에</h2>
    <dl class="facts">${HOME_FACTS.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>
  </div>
</section>

<section class="sec alt">
  <div class="wrap">
    <p class="kicker">이런 적 있으시죠</p>
    <h2>일은 사람 사이에서 멈춥니다</h2>
    <p class="lead">혼자 하는 일은 메모장으로도 굴러갑니다. 막히는 건 고객, 외주 파트너, 근무자가 끼는 순간입니다. 답을 기다리고, 다시 묻고, 누가 무엇을 봤는지 모르게 됩니다.</p>
    <div class="pain-grid">${COLLAB.pains.map(([t, was, now]) => `
      <div class="pain"><b>${esc(t)}</b><div class="was"><span>지금까지</span><p>${esc(was)}</p></div><div class="now"><span>마이웍스에서</span><p>${esc(now)}</p></div></div>`).join("")}
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <p class="kicker">기본 서비스</p>
    <h2>매일 여는 다섯 메뉴</h2>
    <p class="lead">마이웍스를 열면 이 다섯 가지가 있습니다. 어떤 일을 하든 같습니다.</p>
    <div class="five">
      <div><b>오늘</b><p>승인·확인이 필요한 일이 맨 위에 모입니다. 처리하면 사라집니다.</p></div>
      <div><b>일</b><p>프로젝트와 업무, 주간 플랜. 맡기고, 검수 요청을 받고, 승인으로 끝냅니다.</p></div>
      <div><b>거래</b><p>고객 → 견적 → 납품 → 청구·입금. 상대방은 링크에서 승인합니다.</p></div>
      <div><b>돈</b><p>수입·지출과 월별 손익. 각 서비스의 매출·비용이 여기로 모입니다.</p></div>
      <div><b>사람</b><p>함께 일하는 사람은 역할로, 고객·거래처는 연락처로.</p></div>
    </div>
    <a class="text-link" href="/features">기본 기능 자세히 →</a>
  </div>
</section>

<section class="sec alt">
  <div class="wrap">
    <p class="kicker">한 건이 끝나기까지</p>
    <h2>견적에서 입금까지, 각자 버튼 하나씩</h2>
    <p class="lead">한 건의 일에는 여러 사람이 끼지만 각자 할 일은 하나씩입니다. 누가 눌렀는지는 모두 기록되고, 내가 움직일 차례가 되면 ‘오늘 결정할 것’에 올라옵니다.</p>
    <p class="flow-key"><span class="a-me">나</span><span class="a-client">고객</span><span class="a-partner">파트너</span></p>
    ${flowHtml()}
    <p class="muted small flow-note">진행 중에는 ‘진행 상황 공유’ 링크로 고객이 진행률과 업무 목록을 봅니다. 예산·메모·담당자 이름은 나가지 않습니다.</p>
    ${phonesHtml()}
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <p class="kicker">함께 일하는 사람</p>
    <h2>필요한 사람만, 보여 줄 만큼만</h2>
    <p class="lead">같은 프로젝트에 있어도 사람마다 받는 데이터가 다릅니다. 화면에서 가리는 것이 아니라, 보여 주지 않을 내용은 처음부터 그 사람 기기로 보내지 않습니다.</p>
    ${rolesHtml()}
    <div class="two role-more">
      <figure class="shot-frame">
        <img class="shot" src="/site/img/invite.jpg" alt="사람 초대 창 — 초대할 사람, 역할(협력사)과 그 역할이 볼 수 있는 범위 안내, 함께할 프로젝트, 보낼 메시지, 링크 유효 기간 (예시 데이터)"${imgDim("invite.jpg")} loading="lazy">
        <figcaption class="muted small">사람 초대 창. 역할을 고르면 그 사람이 볼 수 있는 범위가 바로 안내됩니다.</figcaption>
      </figure>
      <div>
        <h3>초대는 사람마다 링크 하나</h3>
        <p>연락처에서 사람을 고르고 역할과 프로젝트를 정하면 사람마다 다른 초대 링크가 만들어집니다. 카카오톡·문자·메일로 보내면 받은 사람이 아이디를 만들고 승인 없이 바로 참여합니다.</p>
        <p>보낸 초대는 열어 봤는지, 참여했는지가 보이고 다시 보내거나 취소할 수 있습니다. 결제를 시작한 뒤에도 요금이 붙는 자리는 관리자·직원 좌석뿐이고, 외주 파트너와 현장 근무자는 무료 게스트입니다(등급마다 인원 한도가 있습니다).</p>
        <a class="text-link" href="/collaboration#roles">역할별로 보이는 범위 전체 →</a>
      </div>
    </div>
  </div>
</section>

<section class="sec alt">
  <div class="wrap">
    <p class="kicker">이런 분들이 씁니다</p>
    <h2>하는 일마다 함께하는 사람이 다릅니다</h2>
    <p class="lead">혼자 일해도 함께하는 사람은 있습니다. 하는 일을 고르면 누구와 어떻게 일하게 되는지 보입니다.</p>
    ${tabsHtml()}
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <p class="kicker">확장판</p>
    <h2>필요한 것만 켭니다</h2>
    <p class="lead">매장을 보면서 건물도 관리하고, 온라인으로도 파는 사람이 많습니다. 그래서 확장판은 앱이 아니라 스위치입니다. 켜면 메뉴에 나타나고, 끄면 메뉴만 사라지고 데이터는 남습니다.</p>
    <div class="svc-grid">${SVC.map((s) => svcCard(s)).join("")}</div>
  </div>
</section>

<section class="sec alt">
  <div class="wrap two">
    <div>
      <p class="kicker">알림과 의견</p>
      <h2>다시 묻지 않아도 되게</h2>
      <p>내가 움직일 차례가 되면 알림함에 쌓입니다. 견적 승인과 수정 요청, 납품 확인, 업무 배정, 검수 요청, 의견이 사람마다 따로 갑니다.</p>
      <ul class="checks">
        <li><b>의견</b> — 프로젝트와 매장마다 남기면 함께하는 사람에게 알림이 갑니다</li>
        <li><b>때 맞춘 알림</b> — 업무 마감 전날, 입금 기한·견적 유효기간 전날</li>
        <li><b>아침 요약</b> — 오늘 마감·지연·챙길 것을 하루 한 번. 없는 날은 보내지 않습니다</li>
        <li><b>휴대폰 푸시</b> — ${PRIVACY_NEXT.from}부터 기기마다 켭니다</li>
      </ul>
    </div>
    <figure class="shot-frame">
      <img class="shot" src="/site/img/inbox.jpg" alt="알림함 — 클로드 제안, 견적 수정 요청, 견적 승인, 직원과 외주 파트너가 남긴 의견이 차례로 쌓여 있다 (예시 데이터)"${imgDim("inbox.jpg")} loading="lazy">
      <figcaption class="muted small">알림함. 누가 무엇을 했는지 한 줄씩 쌓이고, 누르면 그 화면으로 갑니다.</figcaption>
    </figure>
  </div>
</section>

<section class="sec">
  <div class="wrap two">
    <div>
      <p class="kicker">AI</p>
      <h2>클로드도 같은 규칙으로 일합니다</h2>
      <p>개인 토큰으로 클로드를 커넥터(MCP)로 연결하면 “오늘 뭐 해야 해?”, “외주 미수금 얼마야?”에 내 워크스페이스 데이터로 답합니다.</p>
      <p>토큰은 만든 사람의 권한 안에서만 읽고, 바꾸는 일은 제안으로만 올라옵니다. 업무 추가나 상태 변경 같은 제안은 ‘오늘 결정할 것’에서 승인해야 반영됩니다.</p>
      <a class="text-link" href="/guide#ai-접속--클로드를-마이웍스에-연결하기">AI 접속 설정 방법 →</a>
    </div>
    <div class="ai-box">
      <div><b>AI가 하는 일</b><ul><li>내 데이터로 묻는 말에 답하기</li><li>업무·연락처·안건 추가를 제안하기</li><li>상태 변경과 메모를 제안하기</li></ul></div>
      <div class="no"><b>AI가 하지 않는 일</b><ul><li>승인 없이 데이터 바꾸기 (자동 반영은 고른 종류만)</li><li>토큰을 만든 사람이 못 보는 것 보기</li><li>협력사·현장 근무자 계정으로 접속하기 (토큰을 만들 수 없음)</li></ul></div>
    </div>
  </div>
</section>

<section class="sec alt">
  <div class="wrap">
    <p class="kicker">맡겨도 되는 이유</p>
    <h2>함께 일할수록 기록이 남고, 새는 곳은 줄어듭니다</h2>
    ${trustHtml()}
  </div>
</section>

<section class="sec">
  <div class="wrap two start">
    <div>
      <p class="kicker">이렇게 시작합니다</p>
      <h2>첫날은 세 가지면 충분합니다</h2>
      <p>설치할 것이 없습니다. PC나 휴대폰 브라우저에서 가입하고, 휴대폰은 홈 화면에 추가하면 앱처럼 열립니다.</p>
      <div class="cta"><a class="btn primary" href="/start">무료로 시작하기</a><a class="btn" href="/guide">가이드 보기</a></div>
    </div>
    ${startHtml()}
  </div>
</section>

<section class="sec alt">
  <div class="wrap">
    <p class="kicker">가격</p>
    <h2>지금은 모두 무료입니다</h2>
    <p class="lead">무료 공개 기간에는 기본 기능과 확장판을 제한 없이 씁니다. 결제를 시작하기 전에 앱 공지로 먼저 알리고, 그때도 데이터는 그대로 남습니다. 아래는 결제를 시작한 뒤의 예정 요금입니다.</p>
    <div class="price-row">
      <div class="price-cell"><b>베이직</b><div class="p">0원</div><p class="muted small">기본 기능 전부. 브랜드 2개, 좌석 2명</p></div>
      <div class="price-cell"><b>프로</b><div class="p">월 12,000원</div><p class="muted small">좌석 5명, 브랜드 무제한, AI 쓰기, 알림</p></div>
      <div class="price-cell"><b>확장판</b><div class="p">월 9,900~19,000원</div><p class="muted small">서비스마다. 2개 이상이면 10% 할인</p></div>
      <div class="price-cell"><b>올인원</b><div class="p">월 49,000원</div><p class="muted small">프로 + 서비스 4개 전부</p></div>
    </div>
    <p class="muted small">예정 요금은 정식 결제를 시작할 때 확정합니다. 비공개 베타 참여자에게 약속한 1년 가격 고정은 그대로 지킵니다. 외주 파트너·현장 근무자 초대와 확인 링크 상대방은 요금이 없습니다.</p>
    <a class="text-link" href="/pricing">전체 가격표와 계산기 →</a>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <p class="kicker">블로그</p>
    <h2>혼자 일하는 사람을 위한 업무 노트</h2>
    <p class="lead">매장과 공간 운영, 외주 거래, 세금, 급여, 광고, 학원·크리에이터 일처럼 혼자 챙겨야 하는 일을 실무 순서대로 정리합니다.</p>
    <div class="post-grid">${["collaboration-guest-access", "minimum-wage-2027", "freelancer-income-tax-return", "freelancer-quote-approval", "party-room-operation-checklist", "academy-tuition-refund"].map((sl) => postCard(ARTICLES.find((a) => a.slug === sl))).join("")}</div>
    <a class="text-link" href="/blog/">글 ${ARTICLES.length}편 모두 보기 →</a>
  </div>
</section>

<section class="sec alt">
  <div class="wrap two start">
    <div>
      <p class="kicker">자주 묻는 질문</p>
      <h2>시작하기 전에 많이 묻는 것</h2>
      <p>마이웍스는 10년 넘게 340개가 넘는 공간을 기획·운영해 온 ㈜블랭크가 직접 쓰려고 만든 도구입니다.</p>
      <a class="text-link" href="/about">만든 이유와 원칙 →</a><br>
      <a class="text-link" href="/faq">자주 묻는 질문 전체 →</a>
    </div>
    ${faqHtml(HOME_FAQ)}
  </div>
</section>

<section class="sec cta-sec">
  <div class="wrap center">
    <h2>지금 시작하면 오늘 화면부터 나옵니다</h2>
    <p class="lead">가입 뒤 5분 안에 첫 데이터가 보이도록 만들었습니다. 쓰다가 서비스를 꺼도 데이터는 남습니다.</p>
    <div class="cta center"><a class="btn primary" href="/start">무료로 시작하기</a><a class="btn" href="/app/">이미 계정이 있어요</a></div>
  </div>
</section>`,
});

// ---------- 서비스 4장 ----------
SVC.forEach((s) => {
  const withList = s.with.map((id) => `<a class="pill" href="/${id}"><i class="dot" style="background:${byId[id].color}"></i>${byId[id].name}</a>`).join("");
  const seo = SVC_SEO[s.id] || {}, faqs = SVC_FAQ[s.id] || [];
  const terms = (seo.terms || []).map((id) => GLOSSARY.find((g) => g.id === id)).filter(Boolean);
  const shot = s.img ? `<figure class="shot-frame"><img class="shot" src="/site/img/${s.img.src}" alt="${esc(s.img.alt)}"${imgDim(s.img.src)} loading="lazy"><figcaption class="muted small">${esc(s.img.alt)}</figcaption></figure>`
    : `<div class="wire"><b>화면 구성(예정)</b><ul>${s.features.map((f) => `<li>${esc(f[0])}</li>`).join("")}</ul><p class="muted small">출시 전 비공개 베타에서 실제 화면을 먼저 보여 드립니다.</p></div>`;
  const statusBox = s.status === "soon"
    ? `<div class="status soon"><b>준비 중</b><p>${esc(s.next)}</p><a class="btn small" href="mailto:spaceblank0100@gmail.com?subject=${encodeURIComponent(`[마이웍스] ${s.name} 베타 참여 신청`)}">베타 참여 신청(메일)</a></div>`
    : `<div class="status ok"><b>지금 쓸 수 있는 것</b><p>${esc(s.now)}</p><p class="muted">${esc(s.next)}</p></div>`;
  page({
    file: `${s.id}.html`, active: s.id,
    title: `${s.seoTitle} | 마이웍스`, ogTitle: `${s.name} — ${s.one}`,
    desc: s.seoDesc,
    crumbs: [[s.name, `/${s.id}`]],
    ldNodes: [svcAppLd(s), ...(faqs.length ? [faqLd(faqs)] : [])],
    images: s.img ? [s.img.src] : [],
    og: { title: s.one, kicker: `마이웍스 확장판 · ${s.name}`, color: s.color, sub: s.line },
    body: `
<section class="hero sub" style="--svc:${s.color}">
  <div class="wrap">
    <p class="kicker"><i class="dot" style="background:${s.color}"></i>마이웍스 확장판 ${statusChip(s)}</p>
    <h1>${s.name}<span class="h-sub">${esc(s.one)}</span></h1>
    ${seo.a ? `<p class="lead answer">${esc(seo.a)}</p>` : `<p class="lead">${esc(s.who)}를 위한 서비스입니다. ${esc(s.line)}.</p>`}
    ${statusBox}
  </div>
</section>
<section class="sec">
  <div class="wrap">
    <h2>이런 분을 위해</h2>
    <ol class="cases">${s.cases.map((c) => `<li>${esc(c)}</li>`).join("")}</ol>
  </div>
</section>
<section class="sec alt">
  <div class="wrap">
    <h2>하는 일</h2>
    <div class="feat-grid">${s.features.map((f) => `<div class="feat"><b>${esc(f[0])}</b><p>${esc(f[1])}</p></div>`).join("")}</div>
  </div>
</section>
<section class="sec">
  <div class="wrap">
    <h2>화면</h2>
    ${shot}
  </div>
</section>
<section class="sec alt">
  <div class="wrap two">
    <div>
      <h2>함께 켜면 좋은 서비스</h2>
      <p>${s.id === "tax" ? "마이택스는 다른 서비스의 매출·비용을 자동으로 받아 집계합니다. 어느 서비스를 켜든 세금 준비는 같이 끝납니다." : "서비스끼리는 데이터를 주고받습니다. 이 서비스의 매출과 비용은 돈 메뉴와 마이택스로 자동으로 흘러갑니다."}</p>
      <div class="pills">${withList}</div>
    </div>
    <div>
      <h2>가격</h2>
      ${s.price ? `<p class="price-line">${esc(s.price)}</p>
      <p class="muted small">결제를 시작한 뒤의 예정 요금입니다. 지금은 무료 공개 기간이라 결제 없이 씁니다. 2개 이상 켜면 각 10% 할인, 프로와 서비스 4개를 전부 켜면 월 49,000원입니다. 결제를 시작하기 전에 앱 공지로 먼저 알리고, 끄면 데이터는 남습니다.</p>` : `<p class="price-line">무료 공개 기간 동안 무료</p>
      <p class="muted small">정식 요금은 아직 정하지 않았습니다. 정하면 결제를 시작하기 전에 앱 공지로 먼저 알리고, 끄면 데이터는 남습니다.</p>`}
      <a class="text-link" href="/pricing">전체 가격표 →</a>
    </div>
  </div>
</section>
${seo.steps ? `<section class="sec">
  <div class="wrap">
    <h2>${s.status === "soon" ? "출시되면 이렇게 시작합니다" : "이렇게 시작합니다"}</h2>
    <ol class="steps">${seo.steps.map(([t, d]) => `<li><div><b>${esc(t)}</b><p>${esc(d)}</p></div></li>`).join("")}</ol>
  </div>
</section>` : ""}
${faqs.length ? `<section class="sec alt">
  <div class="wrap two start">
    <div>
      <p class="kicker">자주 묻는 질문</p>
      <h2>${s.name}에 대해 많이 묻는 것</h2>
      <p>답이 없으면 앱의 ‘문의’나 <a class="inline-link" href="mailto:${BIZ.email}">${BIZ.email}</a>로 물어 주세요.</p>
      ${terms.length ? `<p class="muted small" style="margin-top:18px">이 페이지에 나오는 말</p><div class="pills">${terms.map((g) => `<a class="pill" href="/glossary#${g.id}">${esc(g.term)}</a>`).join("")}</div>` : ""}
    </div>
    ${faqHtml(faqs)}
  </div>
</section>` : ""}
${relatedPosts(s.id, `${s.name}와 관련된 글`, 6)}
<section class="sec cta-sec">
  <div class="wrap center">
    <h2>${s.status === "soon" ? "출시 전에 먼저 써 보고 싶다면" : "오늘부터 쓸 수 있습니다"}</h2>
    <div class="cta center">${s.status === "soon"
      ? `<a class="btn primary" href="mailto:spaceblank0100@gmail.com?subject=${encodeURIComponent(`[마이웍스] ${s.name} 베타 참여 신청`)}">베타 참여 신청</a><a class="btn" href="/start">마이웍스 먼저 시작하기</a>`
      : `<a class="btn primary" href="/start">무료로 시작하기</a><a class="btn" href="/guide">가이드 보기</a>`}</div>
  </div>
</section>`,
  });
});

// ---------- 가격 ----------
// 답은 이용약관(제9·10·16조)과 같아야 한다.
const PRICE_FAQ = [
  ["지금 돈을 내야 하나요?", "아닙니다. 지금은 무료 공개 기간이라 기본 기능과 확장판(마이스토어·마이셀러)을 모두 무료로 씁니다. 카드 등록도 받지 않습니다. 결제를 시작하기 전에 앱 공지로 먼저 알립니다."],
  ["유료로 바뀌면 어떻게 되나요?", "결제하지 않은 워크스페이스는 베이직 규칙으로 돌아갑니다. 데이터는 그대로 남고, 확장판 메뉴만 사라집니다. 결제하면 그대로 다시 보입니다."],
  ["서비스를 끄면 데이터는요?", "남습니다. 전체 백업에도 포함되고, 언제든 백업 파일(JSON)로 내려받을 수 있습니다. 재무와 주문은 CSV로도 내보냅니다."],
  ["근무자나 세무사도 요금을 내나요?", "아닙니다. 현장 근무자·파트너·전문가(세무사·관리업체·중개사)는 무료 게스트입니다. 돈을 받는 좌석은 관리자·직원뿐입니다."],
  ["고객이 확인 링크를 열 때 비용이 드나요?", "아닙니다. 상대방은 계정도, 요금도 없습니다."],
  ["거래 수수료가 있나요?", "없습니다. 월 이용료만 받습니다. 플랫폼 수수료 위에 또 하나의 %를 더하지 않습니다."],
  ["세금계산서를 받을 수 있나요?", "결제가 시작되면 요청하시는 대로 세금계산서나 현금영수증을 발행합니다."],
  ["해지와 환불은 어떻게 하나요?", "앱의 ‘문의’나 이메일로 언제든 해지를 요청할 수 있습니다. 결제 후 7일 안에 유료 기능을 쓰지 않았다면 전액 환불하고, 월 결제는 다음 결제일부터 청구하지 않습니다. 연 결제는 쓴 개월 수를 월 정가로 빼고 남은 금액을 돌려드립니다."],
];
page({
  file: "pricing.html", active: "pricing",
  title: "가격 — 업무관리 프로그램 무료로 시작 | 마이웍스", desc: "마이웍스는 무료 공개 기간입니다. 기본 기능과 확장판을 모두 무료로 씁니다. 결제를 시작한 뒤의 예정 요금(프로 월 12,000원, 확장판 월 9,900~19,000원)과 계산기를 확인하세요.",
  og: { title: "지금은 모두 무료입니다", kicker: "마이웍스 가격", sub: "결제 시작 전에 앱 공지로 먼저 알립니다" },
  crumbs: [["가격", "/pricing"]],
  ldNodes: [APP_LD, faqLd(PRICE_FAQ)],
  body: `
<section class="hero sub">
  <div class="wrap">
    <p class="kicker">가격</p>
    <h1>지금은 모두 무료입니다</h1>
    <p class="lead">무료 공개 기간에는 기본 기능과 확장판을 제한 없이 씁니다. 아래는 결제를 시작한 뒤의 예정 요금입니다. 정식 요금은 결제를 시작할 때 확정하고, 시작하기 전에 앱 공지로 먼저 알립니다.</p>
  </div>
</section>
<section class="sec">
  <div class="wrap">
    <div class="table-wrap stack-wrap">
      <table class="price-table">
        <thead><tr><th>구분</th><th>월 요금</th><th>포함</th></tr></thead>
        <tbody>
          <tr><td><b>마이웍스 베이직</b></td><td class="num">0원</td><td data-label="포함">${esc(PRICING.basic.note)}</td></tr>
          <tr><td><b>마이웍스 프로</b></td><td class="num">${won(PRICING.pro.price)}<span class="sub">연 결제 시 ${won(PRICING.pro.year)}/월</span></td><td data-label="포함">${esc(PRICING.pro.note)}</td></tr>
          ${SVC.filter((s) => PRICING.svc[s.id]).map((s) => `<tr><td><i class="dot" style="background:${s.color}"></i><b>${s.name}</b></td><td class="num">${won(PRICING.svc[s.id])}</td><td data-label="포함">${esc(s.price.replace(/^월 [\d,]+원 · /, ""))}</td></tr>`).join("")}
          ${SVC.filter((s) => !PRICING.svc[s.id]).map((s) => `<tr><td><i class="dot" style="background:${s.color}"></i><b>${s.name}</b></td><td class="num">미정</td><td data-label="포함">무료 공개 기간에는 무료. 정식 요금은 정한 뒤 앱 공지로 먼저 알립니다</td></tr>`).join("")}
          <tr><td><b>서비스 2개 이상</b></td><td class="num">각 10% 할인</td><td data-label="예">예: 마이스토어 + 마이택스 = 26,010원/월</td></tr>
          <tr><td><b>마이웍스 올인원</b></td><td class="num">${won(PRICING.all)}<span class="sub">연 결제 시 ${won(PRICING.allYear)}/월</span></td><td data-label="포함">프로 + 서비스 4개 전부. 개별 합산(78,900원) 대비 약 38% 할인</td></tr>
          <tr><td><b>추가 좌석</b></td><td class="num">1명당 ${won(PRICING.seat)}</td><td data-label="비고">관리자·직원 좌석. 현장 근무자·파트너·전문가·확인 링크 상대방은 무료</td></tr>
        </tbody>
      </table>
    </div>
    <h3>실비 항목</h3>
    <div class="table-wrap stack-wrap">
      <table class="stack">
        <thead><tr><th>항목</th><th>요금</th><th>비고</th></tr></thead>
        <tbody>
          <tr><td>알림톡·문자 발송</td><td data-label="요금">건당 실비 + 10원</td><td data-label="비고">프로에 월 100건 포함</td></tr>
          <tr><td>AI 사용량</td><td data-label="요금">프로에 월 기본량 포함</td><td data-label="비고">초과분은 사용량 단위로 안내 뒤 과금</td></tr>
          <tr><td>파일 저장</td><td data-label="요금">베이직 1GB · 프로 10GB</td><td data-label="비고">추가 10GB당 2,000원/월</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</section>
<section class="sec alt">
  <div class="wrap calc">
    <h2>월 금액 계산기</h2>
    <p class="lead">쓸 서비스와 좌석 수를 고르면 월 금액이 바로 보입니다.</p>
    <div class="calc-grid">
      <div class="calc-form">
        <label class="row"><input type="checkbox" id="c-pro" checked> <b>마이웍스 프로</b> <span class="muted">${won(PRICING.pro.price)}</span></label>
        ${SVC.filter((s) => PRICING.svc[s.id]).map((s) => `<label class="row"><input type="checkbox" class="c-svc" data-id="${s.id}" data-price="${PRICING.svc[s.id]}"> <i class="dot" style="background:${s.color}"></i><b>${s.name}</b> <span class="muted">${won(PRICING.svc[s.id])}</span></label>`).join("")}
        <label class="row"><span>추가 좌석(관리자·직원)</span><input type="number" inputmode="numeric" id="c-seats" min="0" max="50" value="0" class="inline"> <span class="muted">1명당 ${won(PRICING.seat)}</span></label>
        <label class="row"><input type="checkbox" id="c-year"> 연 결제로 계산</label>
      </div>
      <div class="calc-out">
        <div class="calc-total"><span class="muted">월 합계</span><div class="p" id="c-total">0원</div></div>
        <ul id="c-lines" class="calc-lines"></ul>
        <p class="muted small" id="c-note"></p>
      </div>
    </div>
  </div>
</section>
<section class="sec">
  <div class="wrap">
    <h2>자주 묻는 것</h2>
    ${faqHtml(PRICE_FAQ)}
    <a class="text-link" href="/faq">자주 묻는 질문 전체 →</a>
  </div>
</section>`,
});

// ---------- 가이드 (README → HTML) ----------
const readmePath = process.argv[3];
if (readmePath && fs.existsSync(readmePath)) {
  const { execSync } = require("child_process");
  let html = execSync(`pandoc "${readmePath}" -f gfm -t html --wrap=none`, { encoding: "utf8" });
  // 첫 h1(제목)과 그 아래 소개 블록은 사이트가 대신하므로, 첫 "---" 이후부터 쓴다
  const cut = html.indexOf("<hr />");
  if (cut > 0) html = html.slice(cut + 6);
  // 운영자용 배포 절차(이번 버전 올리는 방법)는 README에만 둔다
  html = html.split(/(?=<h2 id=)/).filter((sec) => !/^<h2 id="[^"]*올리는-방법/.test(sec)).join("");
  // h2 id → 한글 앵커 유지(pandoc이 만든 id 사용)
  const toc = [];
  html = html.replace(/<h2 id="([^"]+)">([^<]+)<\/h2>/g, (m, id, t) => { toc.push([id, t]); return `<h2 id="${id}">${t}</h2>`; });
  html = html.replace(/사이트주소\/#\/link\//g, "사이트주소/app/#/link/");
  // 표: 모바일에서 행마다 카드로 쌓을 수 있게 머리글을 data-label로 붙인다
  html = html.replace(/<table>([\s\S]*?)<\/table>/g, (m, inner) => {
    const heads = [...inner.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((x) => x[1].replace(/<[^>]+>/g, "").trim());
    const body = inner.replace(/<tr([^>]*)>([\s\S]*?)<\/tr>/g, (tm, ta, cells) => {
      let i = 0;
      return `<tr${ta}>` + cells.replace(/<td([^>]*)>/g, (cm, ca) => { const h = heads[i++] || ""; return h ? `<td${ca} data-label="${h.replace(/"/g, "&quot;")}">` : `<td${ca}>`; }) + "</tr>";
    });
    return `<div class="table-wrap stack-wrap"><table class="stack${heads.length <= 2 ? " two-col" : ""}">${body}</table></div>`;
  });
  page({
    file: "guide.html", active: "guide",
    og: { title: "마이웍스 사용 안내", kicker: "마이웍스 가이드", sub: "처음 시작부터 확장판, 알림, AI 접속까지" },
    title: "가이드 — 마이웍스 사용 안내", desc: "마이웍스 사용 안내. 가입과 시작, 오늘 결정할 것, 사람과 초대, 거래(견적·청구), 마이스토어·마이셀러·마이택스·마이피플·마이마케팅·마이크리에이터·마이에듀, 알림과 문자, 확인 링크, AI 접속, 데이터 백업을 설명합니다.",
    crumbs: [["가이드", "/guide"]],
    body: `
<section class="hero sub">
  <div class="wrap">
    <p class="kicker">가이드</p>
    <h1>마이웍스 사용 안내</h1>
    <p class="lead">지금 운영 중인 버전 기준입니다. 기능이 바뀌면 공지와 함께 이 페이지를 고칩니다. 낱말 뜻이 궁금하면 <a class="inline-link" href="/glossary">용어 사전</a>을 보세요.</p>
    <div class="guide-quick">
      <a class="pill" href="#이용-흐름">처음 시작</a><a class="pill" href="#등급--지금은-무료-공개-기간">등급</a><a class="pill" href="#홈--오늘-결정할-것">오늘 결정할 것</a><a class="pill" href="#사람--구성원과-연락처">사람·초대</a><a class="pill" href="#확인-링크--계정-없는-상대에게-보내기">확인 링크</a><a class="pill" href="#ai-접속--클로드를-마이웍스에-연결하기">AI 접속</a>
    </div>
  </div>
</section>
<section class="sec guide">
  <div class="wrap guide-grid">
    <details class="guide-toc" open><summary><span>목차 <span class="muted">${toc.length}개</span></span></summary><nav>${toc.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join("")}</nav></details>
    <article class="doc">${html}</article>
  </div>
</section>`,
  });
}

// ---------- 공지 ----------
page({
  file: "notice.html", active: "notice", lastmod: "2026-11-28",
  title: "공지사항 — 마이웍스 업데이트 소식", desc: "마이웍스 공지사항. 새 기능과 확장판 출시, 바뀐 점, 이용약관·개인정보처리방침 변경을 날짜순으로 남깁니다.",
  og: { title: "업데이트 소식", kicker: "마이웍스 공지사항" },
  crumbs: [["공지", "/notice"]],
  body: `
<section class="hero sub"><div class="wrap"><p class="kicker">공지</p><h1>바뀐 점</h1><p class="lead">배포할 때마다 한 줄씩 남깁니다. 장애가 있으면 맨 위에 적습니다.</p></div></section>
<section class="sec"><div class="wrap doc">
  <div class="notice"><time>2026. 11. 28.</time><h3>블로그 글 14편과 용어 사전을 더했습니다</h3>
    <p>사장님들이 자주 찾는 내용을 새 글로 정리했습니다. <a href="/blog/minimum-wage-2027">2027년 최저임금</a>, <a href="/blog/weekly-holiday-pay">주휴수당 계산법</a>, <a href="/blog/payslip-requirements">임금명세서</a>, <a href="/blog/part-time-labor-contract">아르바이트 근로계약서</a>, <a href="/blog/freelancer-income-tax-return">프리랜서 종합소득세</a>, <a href="/blog/simplified-vs-general-taxpayer">간이과세자와 일반과세자</a>, <a href="/blog/academy-tuition-refund">학원 수강료 환불 기준</a>, <a href="/blog/sponsorship-rate-card">협찬 단가</a>, <a href="/blog/sponsored-content-disclosure">협찬 광고 표시</a>, <a href="/blog/roas-cpa-small-business">ROAS·CPA 계산</a> 등입니다. 세금·노무 숫자는 공식 자료를 확인해 출처를 함께 적었습니다.</p>
    <p>원천징수 3.3%, 간이과세자, 주휴수당, 교습비 반환 기준, ROAS 같은 말을 한두 문장으로 푼 <a href="/glossary">용어 사전</a>도 열었습니다. 블로그 글마다 맨 위에 핵심 요약을, 맨 아래에 자주 묻는 질문을 붙였고, 확장판 소개 페이지에도 자주 묻는 질문과 시작하는 순서를 더했습니다.</p></div>
  <div class="notice"><time>2026. 11. 21.</time><h3>마이에듀를 열었습니다</h3>
    <p><a href="/edu">마이에듀</a>는 학원·교습소·공부방·과외·레슨을 운영하는 분을 위한 확장판입니다. 반과 시간표를 만들면 그날 수업이 화면에 뜨고, 누르면 그 반 명단에서 출석·지각·결석을 고릅니다. 진도와 과제도 같은 창에서 적습니다. 강사를 현장 근무자로 초대하면 휴대폰에서 자기 반의 출결과 수업 기록만 적고, 수강료와 연락처는 보지 못합니다.</p>
    <p>수강료는 청구일에 학생마다 초안을 만들어 두고, 원장님이 확인해 확정한 뒤에야 보호자에게 보입니다. 그달 중간에 시작한 학생은 수업 횟수만큼 계산하고, 회차권은 출석할 때마다 한 회씩 줄어듭니다. 납부를 확인하면 돈 메뉴로 이어지고, 그만둔 학생은 학원법의 반환 기준에 맞춰 돌려줄 금액을 계산해 볼 수 있습니다.</p>
    <p>보호자에게는 학생마다 링크 하나를 보냅니다. 가입 없이 시간표·출결·진도·과제·수강료·영수증을 보고, 결석이나 늦음을 미리 알리거나 수강료를 보냈다고 알릴 수 있습니다. 연락처와 상담 기록은 나가지 않습니다.</p>
    <p>이에 맞춰 ${PRIVACY_NEXT.from}에 시행하는 <a href="/privacy">개인정보처리방침</a> 변경 내용에 마이에듀 항목(보호자 페이지에서 받는 내용, 만 14세 미만 학생 정보를 다루는 방법)을 덧붙였습니다.</p></div>
  <div class="notice"><time>2026. 11. 21.</time><h3>항목이 많은 기록을 읽을 때 생길 수 있던 오류를 막았습니다</h3>
    <p>예약, 주문, 견적서·청구서, 광고 캠페인처럼 칸이 많은 기록을 읽을 때 데이터베이스의 한도(함수 하나에 넣을 수 있는 값의 수)를 넘을 수 있는 부분이 있었습니다. 한도 안에서 나눠 읽도록 바꿨고, 저장된 데이터와 화면은 그대로입니다.</p></div>
  <div class="notice"><time>2026. 11. 20.</time><h3>개인정보처리방침이 ${PRIVACY_NEXT.from}부터 바뀝니다</h3>
    <p>알림, 문자·알림톡, 홈택스 자동 수집을 더하면서 <a href="/privacy">개인정보처리방침</a>에 내용을 추가합니다. 바뀐 방침은 ${PRIVACY_NEXT.from}부터 시행하고, 추가되는 부분은 방침 본문에 따로 표시해 두었습니다.</p>
    <p>추가되는 내용은 네 가지입니다. 첫째, 휴대폰 알림을 켠 기기의 푸시 수신 주소와 암호화 키를 처리 항목에 넣습니다. 둘째, 홈택스 자동 수집을 쓰는 워크스페이스에 한해 수집을 맡는 ㈜링크허브(팝빌)를 수탁자로 추가합니다. 셋째, 이용자가 자기 솔라피 계정으로 보내는 문자·알림톡과 그 발송 기록(1년 보관)을 설명합니다. 넷째, 알림 내역(45일 보관)과 미디어킷 협업 문의에서 받는 항목을 적습니다.</p>
    <p>휴대폰 푸시 알림과 홈택스 자동 수집은 시행일 전에는 열지 않습니다. 변경에 동의하지 않으면 앱의 ‘문의’나 이메일로 계정 삭제를 요청할 수 있습니다.</p></div>
  <div class="notice"><time>2026. 11. 20.</time><h3>알림함, 문자·알림톡, 빠른 입력을 더했습니다</h3>
    <p><b>알림.</b> 견적 승인과 수정 요청, 납품 확인, 업무 배정, 검수 요청, 참여 요청처럼 내가 알아야 할 일이 생기면 알림함에 쌓입니다. 왼쪽 메뉴의 ‘알림’, 휴대폰에서는 위쪽 종을 누르면 됩니다. 업무 마감 전날, 입금 기한 전날, 세금 일정 사흘 전에도 알려 주고, 아침에는 오늘 챙길 것을 한 번에 모아 줍니다. 받을 종류와 방해 금지 시간은 알림 설정에서 고릅니다. 앱을 닫아 두어도 오는 휴대폰 푸시 알림은 바뀐 개인정보처리방침이 시행되는 ${PRIVACY_NEXT.from} 뒤에 엽니다.</p>
    <p><b>문자·알림톡.</b> 견적서·청구서·납품 확인 링크를 만든 창에서 바로 고객 휴대폰으로 보낼 수 있습니다. 연동·데이터 → 문자·알림톡에서 내 솔라피(SOLAPI) 계정을 연결하면 되고, 발송 요금은 솔라피에 직접 냅니다. 마이웍스가 따로 받는 돈은 없습니다. 입금 기한 안내, 견적 회신 요청, 예약 전날 이용 안내는 자동으로 보내도록 켤 수 있습니다(처음에는 모두 꺼져 있습니다). 자동 안내는 오전 9시부터 오후 8시 사이에만 나가고, 보내기 직전에 입금됐는지 다시 확인합니다. 거래와 관련된 안내만 보내며 광고 문자는 보내지 않습니다.</p>
    <p><b>빠른 입력과 찾기.</b> 어느 화면에서든 한 줄로 적으면 됩니다. ‘내일까지 견적서 보내기’는 업무로, ‘점심 12,000원’은 지출로, ‘김지수 010-1234-5678’은 연락처로 들어갑니다. 프로젝트·업무·연락처 이름을 적으면 그 화면으로 갑니다. PC에서는 Ctrl+K나 /, 휴대폰에서는 아래 가운데 ＋를 누릅니다. 휴대폰 아래 탭은 홈·보드·입력·돈·전체 다섯 칸으로 줄였고 나머지 메뉴는 ‘전체’에 모았습니다. 새로 가입하면 하는 일을 고르는 시작 안내가 먼저 나오고, 고른 일에 맞는 확장판이 켜집니다.</p>
    <p><b>홈택스 자동 수집(준비 중).</b> 마이택스의 증빙 탭에 홈택스의 전자세금계산서와 현금영수증을 날마다 가져오는 기능을 만들어 두었습니다. 수집 서비스와 연동을 마치는 대로 ${PRIVACY_NEXT.from} 뒤에 엽니다. 그때까지는 지금처럼 홈택스에서 받은 파일을 올려 쓰시면 됩니다.</p>
    <p>휴대폰 홈 화면에 마이웍스를 추가하면 앱처럼 열립니다. 아이폰은 사파리의 공유 → ‘홈 화면에 추가’, 안드로이드는 크롬 메뉴의 ‘앱 설치’나 ‘홈 화면에 추가’를 누릅니다.</p></div>
  <div class="notice"><time>2026. 11. 20.</time><h3>마이크리에이터를 열었습니다</h3>
    <p><a href="/creator">마이크리에이터</a>는 유튜브·인스타그램·블로그 같은 채널을 운영하는 분을 위한 확장판입니다. 들어온 협찬 제안을 건마다 적으면 문의 → 협의 → 계약 → 제작 → 검수 → 게시 → 정산으로 흐르고, 초안·게시 마감과 입금 예정일, 광고 표기 점검을 ‘챙길 것’으로 알려 줍니다. 다른 브랜드와 맺은 독점 조건이 걸려 있으면 새 건을 적을 때 먼저 보여 줍니다.</p>
    <p>브랜드에게는 링크 세 가지를 보냅니다. 조건 확인서는 금액·만들 것·일정·수정 횟수·2차 활용·독점 조건을 정리한 페이지로, 담당자가 가입 없이 확인하거나 수정을 요청하고 확인한 조건은 날짜와 함께 남습니다. 결과 보고서는 게시 주소와 조회·좋아요·댓글 숫자를 보여 줍니다. 미디어킷은 채널 숫자와 대표 콘텐츠가 담긴 내 소개 페이지이고, 브랜드가 그 자리에서 남긴 문의는 협찬 보드의 ‘문의’ 칸에 들어옵니다. 세 링크 어디에도 메모와 다른 브랜드와의 조건은 나가지 않습니다.</p>
    <p>수익은 플랫폼 광고수익·협찬·제휴 수수료·후원·판매로 나눠 모으고, 해외 수익은 외화와 환율로 적습니다. 3.3% 원천징수와 부가세를 계산해 실제 입금액을 보여 주고, 달마다 돈 메뉴로 보내면 마이택스로 이어집니다. 단가는 지어낸 시세가 아니라 마친 협찬의 금액과 결과 조회수로 계산한 내 기록을 보여 줍니다. 확장판 메뉴에서 켜면 바로 쓸 수 있고, 무료 공개 기간에는 무료입니다. 세금 계산과 광고 표기 안내는 참고용입니다.</p></div>
  <div class="notice"><time>2026. 11. 20.</time><h3>마이마케팅을 열었습니다</h3>
    <p><a href="/marketing">마이마케팅</a>은 광고와 홍보를 한곳에서 보는 확장판입니다. 네이버 파워링크·플레이스, 인스타그램·페이스북 광고, 유튜브, 블로그, 체험단, 문자·알림톡까지 채널별 캠페인으로 묶어 광고비·노출·클릭·전환·매출을 같은 눈금으로 견줍니다. 광고 관리자에서 받은 보고서 파일(엑셀·CSV)을 올리면 열을 알아서 맞추고, 같은 파일을 두 번 올려도 겹치지 않습니다. 네이버 검색광고와 메타 광고는 연결해 두면 화면을 열 때 가져옵니다.</p>
    <p>모드는 세 가지입니다. 기본은 기록하고 봅니다. 최적화는 클릭률·클릭 단가·전환율을 보고 캠페인마다 고칠 것과 순서를 짚어 주고, 채널별 설정 점검표로 어디를 왜 손봐야 하는지 안내합니다. 부스터는 목표 전환당 비용(객단가와 마진율로 계산한 손익분기에서 출발합니다)에 견줘 예산을 어디서 어디로 얼마나 옮길지, 어느 소재를 끄고 어디에 모을지를 숫자로 냅니다. 광고 관리자에서 바꾼 뒤 ‘했어요’를 누르면 앞뒤 기간을 견줘 효과를 보여 줍니다. 광고 계정의 예산이나 입찰을 마이웍스가 대신 바꾸지는 않습니다.</p>
    <p>콘텐츠 달력, 키워드 조합기, 기획 마법사(업종·목표·예산을 넣으면 채널 배분과 캠페인, 처음 할 일, 한 달 콘텐츠를 한 번에 만듭니다)도 함께 넣었습니다. 달마다 광고비를 돈 메뉴로 보낼 수 있고, 클로드를 연결하면 성과를 읽고 실행안과 콘텐츠 초안을 제안합니다. 확장판 메뉴에서 켜면 바로 쓸 수 있고, 무료 공개 기간에는 무료입니다. 점검 기준과 손익분기 숫자는 참고값이니 내 사업에 맞게 설정에서 고쳐 쓰세요.</p></div>
  <div class="notice"><time>2026. 11. 17.</time><h3>마이택스와 마이피플을 열었습니다</h3>
    <p><a href="/tax">마이택스</a>는 돈 메뉴와 각 확장판의 기록을 모아 손익과 현금 흐름을 보여 줍니다. 매출원가·수수료·인건비 같은 손익 항목을 내 사업에 맞게 직접 정할 수 있고, 월·분기·연 단위 KPI 목표를 세워 달성률을 기간별로 확인합니다. 사업자가 여러 개라면 브랜드·매장·확장판별로 어느 사업자의 돈인지 정해 두면 자동으로 나뉩니다.</p>
    <p>신고 자료 탭에서는 부가세를 홈택스 신고서 칸 그대로, 종합소득세는 과세표준과 세율까지 추정해 보여 줍니다. 내 계좌끼리 옮긴 돈, 보증금, 빌린 돈처럼 사업과 무관한 돈은 사유를 남기고 신고 자료에서 뺄 수 있습니다. 실제 사업 매출을 빼면 과소신고가 되므로, 카드·현금영수증·세금계산서처럼 국세청에 이미 자료가 있는 매출은 뺄 때 한 번 더 확인합니다. 홈택스에서 받은 세금계산서·현금영수증·카드 내역 파일을 올리면 돈 기록과 자동으로 맞추고, 세금 달력은 휴대폰 일정으로 내보낼 수 있습니다. 세금 숫자는 모두 참고용 추정이며, 신고는 홈택스나 세무사를 통해 합니다.</p>
    <p><a href="/people">마이피플</a>은 ‘사람’ 메뉴를 넓힌 것입니다. 연락처마다 별점과 협업 이력, 레퍼런스, 명함 사진을 남길 수 있고, 아르바이트·직원·건당 근무자의 근무표와 휴대폰 출퇴근, 급여 계산(주휴수당, 4대보험·3.3%·일용직 원천징수 포함), 임금명세서 링크, 근로계약서 인쇄를 지원합니다. 급여와 임금 정보는 워크스페이스 관리자만 봅니다. 두 확장판 모두 확장판 메뉴에서 켜면 바로 쓸 수 있고, 무료 공개 기간에는 무료입니다.</p></div>
  <div class="notice"><time>2026. 11. 17.</time><h3>지금은 모두 무료입니다 — 마이스토어·마이셀러를 정식으로 열었습니다</h3>
    <p>결제를 시작하기 전까지 무료 공개 기간으로 운영합니다. 기본 기능과 확장판(마이스토어·마이셀러)을 제한 없이 쓸 수 있고, 카드 등록도 받지 않습니다. 결제를 시작하기 전에는 앱 공지로 먼저 알립니다.</p>
    <p><a href="/store">마이스토어</a>는 음식·카페, 소매·무인매장, 예약형 매장, 공간대여·숙박 네 업종을 지원합니다. 업종을 고르면 오픈·마감 점검 항목이 준비되고, 근무자는 휴대폰으로 점검과 일 마감(결제수단별 매출·시재)을 제출합니다. 담당자별 시간 예약, 소모품 부족 알림, 리뷰·문의 기록도 함께 넣었습니다.</p>
    <p><a href="/seller">마이셀러</a>에는 송장 일괄 처리(택배 접수 파일 → 송장 파일 올리기 → 채널별 송장 등록 파일), 옵션별 재고와 움직임 기록, 공급처 발주서와 확인 링크, 입고, 반품·교환, 상품별 손익과 정산 대사를 더했습니다. 앱 메뉴 이름도 ‘스페이스’는 ‘마이스토어’, ‘커머스’는 ‘마이셀러’, ‘아웃소싱’은 ‘거래’로 바꿨고, 수입·지출을 모아 보는 ‘돈’ 메뉴와 확장판을 켜고 끄는 ‘확장판’ 메뉴를 새로 만들었습니다.</p></div>
  <div class="notice"><time>2026. 11. 17.</time><h3>연락처 가져오기, 사람마다 초대 링크, 진행 상황 공유를 추가했습니다</h3>
    <p>사람 → 연락처에서 구글 연락처·아이폰·안드로이드·네이버·엑셀 파일을 올리면 연락처를 한 번에 옮길 수 있습니다. 파일은 브라우저 안에서만 읽고, 고른 사람만 저장합니다.</p>
    <p>‘사람 초대’에서 연락처를 고르면 사람마다 다른 초대 링크가 만들어집니다. 카카오톡·문자·메일로 보내면 받은 사람이 아이디를 만들고 승인 없이 바로 프로젝트에 참여합니다. 프로젝트 화면의 ‘진행 상황 공유’로는 고객에게 진행률과 업무 목록을 로그인 없이 보여 줄 수 있습니다. 함께 일하는 분께 마이웍스를 소개할 수 있는 소개 링크도 사람 메뉴에 넣었습니다.</p></div>
  <div class="notice"><time>2026. 11. 16.</time><h3>블로그·자주 묻는 질문·기본 기능·회사 소개 페이지를 열었습니다</h3>
    <p><a href="/blog/">블로그</a>에 파티룸·무인매장 운영, 견적서와 미수금, 세금 일정, 임대관리, 온라인 판매, AI 연결에 관한 글 ${ARTICLES.length}편을 올렸습니다. <a href="/features">기본 기능</a> 페이지에서 오늘·일·거래·돈·사람 메뉴를 한 번에 볼 수 있고, <a href="/faq">자주 묻는 질문</a>에 가입·요금·데이터·AI 연결에 관한 답을 모았습니다. 마이웍스를 만드는 회사는 <a href="/about">회사 소개</a>에 적었습니다.</p>
    <p>네이버·구글·Bing 검색에 사이트를 등록하고, 새 글을 받아 볼 수 있는 <a href="/rss.xml">RSS</a>를 추가했습니다. 가격 페이지의 해지·환불 안내를 이용약관과 같은 내용으로 맞췄습니다. 앱과 데이터에는 바뀐 것이 없습니다.</p></div>
  <div class="notice"><time>2026. 11. 2.</time><h3>새 주소 myworks.ai.kr, 이용약관·개인정보처리방침 확정</h3>
    <p>마이웍스의 주소가 <b>myworks.ai.kr</b>로 바뀌었습니다. 예전 주소(myworkspro.pages.dev)나 www를 붙인 주소로 들어와도 새 주소로 자동으로 옮겨집니다. 브라우저가 주소별로 로그인을 따로 기억하기 때문에 새 주소에서 한 번 다시 로그인해 주세요. 데이터는 그대로입니다. 클로드 같은 AI를 MCP로 연결해 두셨다면 예전 주소도 계속 동작하지만, 연동·데이터 → AI 접속에 나오는 새 주소로 바꿔 두시길 권합니다.</p>
    <p><a href="/terms">이용약관</a>과 <a href="/privacy">개인정보처리방침</a>을 확정했습니다. 개인정보처리방침은 오늘부터, 이용약관은 11월 9일부터 시행합니다. 처리방침에는 데이터를 보관하는 Cloudflare(미국 본사, 데이터베이스는 아시아·태평양 지역)로의 국외 이전 항목·국가·시기·방법·기간과 거부 방법을 적었습니다. 홈페이지 아래에 사업자 정보를 표시했고, 가입 화면에 약관 동의 칸을 추가했습니다.</p></div>
  <div class="notice"><time>2026. 11. 2.</time><h3>운영자용 ‘총괄관리’와 앱 안 문의·공지를 추가했습니다</h3>
    <p>운영자 계정의 ‘운영’ 메뉴를 ‘총괄관리’로 바꾸고 현황, 워크스페이스, 가입·베타, 결제·매출, 문의, 공지, 기록, 오픈 준비 화면을 붙였습니다. 운영자는 <code>/admin</code> 주소로 바로 들어갈 수 있습니다. 운영자에게도 각 워크스페이스의 업무 내용은 보이지 않고, 계정 목록과 기록 개수만 보입니다.</p>
    <p>가입 화면에 ‘베타 코드’ 칸이 생겼습니다. 초대받은 코드를 넣으면 승인을 기다리지 않고 바로 시작합니다. 앱의 ‘문의’ 버튼으로 운영자에게 오류나 의견을 보낼 수 있고, 답변은 같은 창과 홈 화면에서 확인합니다. 점검이나 바뀐 점은 앱 화면 위 공지로 알려 드립니다.</p></div>
  <div class="notice"><time>2026. 11. 2.</time><h3>화면 폭에 따라 깨지던 곳을 고쳤습니다</h3>
    <p>‘시작하기’ 페이지의 단계 설명이 좁은 칸에 눌려 보이던 문제를 고쳤습니다. 폰에서는 가격표와 가이드의 표가 옆으로 잘리지 않고 한 줄씩 쌓여 보이고, 태블릿에서는 서비스·가격 카드가 두 줄로 정리됩니다. 한글이 단어 중간에서 끊기지 않게 줄바꿈 규칙을 바꾸고, 폰·태블릿에서 누르기 쉽도록 링크와 버튼 크기를 키웠습니다.</p>
    <p>‘회원가입 하러 가기’를 누르면 앱의 가입 화면이 바로 열립니다(<code>/app/#signup</code>).</p>
    <p>앱에서도 폰과 태블릿(가로 1024px)에서 홈·외주·판매 화면의 카드가 화면 밖으로 밀려 옆으로 흔들리던 문제를 고쳤습니다. 고객에게 보내는 확인 링크의 금액이 폰에서 두 줄로 끊기지 않게 했고, 한글이 단어 중간에서 끊기지 않게 했습니다. 데이터와 서버에는 바뀐 것이 없습니다.</p></div>
  <div class="notice"><time>2026. 10. 31.</time><h3>공개 홈페이지를 열고 주소 체계를 바꿨습니다</h3>
    <p>첫 화면(<code>/</code>)은 이제 소개 페이지입니다. 앱은 <code>/app/</code>으로 옮겼고, 로그인된 기기에서 첫 화면을 열면 자동으로 앱이 열립니다. 예전에 보낸 확인 링크(<code>/#/link/…</code>)와 초대 링크(<code>/#join=…</code>)는 그대로 동작합니다. 홈 화면에 추가해 둔 바로가기도 그대로 쓸 수 있습니다.</p>
    <p>마이웍스를 대표 서비스로 두고 마이스토어·마이빌딩·마이택스·마이셀러 네 분야 서비스로 넓히는 계획을 소개 페이지와 가격 페이지에 적었습니다. 지금 운영 중인 스페이스·아웃소싱·커머스 모듈은 그대로 쓸 수 있고, 다음 배포부터 새 이름과 자리로 차례로 옮깁니다.</p></div>
  <div class="notice"><time>2026. 10. 21.</time><h3>v4 반영 확인</h3><p>저장소의 파일이 10월 10일 최종본과 같은지 확인했습니다. 운영 데이터에는 변화가 없습니다.</p></div>
  <div class="notice"><time>2026. 10. 10.</time><h3>v4 — 등급, 오늘 결정할 것, 검수, 사람, 확인 링크, AI 접속, 아웃소싱·커머스</h3>
    <p>베이직·프로 등급과 모듈 스위치, 홈의 ‘오늘 결정할 것’, 검수 요청·승인 흐름, 구성원과 연락처, 계정 없는 상대에게 보내는 확인 링크(견적 승인·납품 확인·청구서), 클로드를 연결하는 AI 접속(개인 토큰·MCP, 제안 → 승인), 아웃소싱·커머스 모듈, 스페이스의 채널별 수수료율, 운영 콘솔의 등급 설정을 더했습니다. 서버 테스트 418건, 화면 테스트 282건을 통과했습니다.</p></div>
</div></section>`,
});

// ---------- 시작하기 ----------
page({
  file: "start.html", active: "start",
  title: "시작하기 — 마이웍스 무료 가입 안내", desc: "마이웍스 가입 안내. 카드 등록 없이 회원가입하면 바로 워크스페이스가 열립니다. 무료 공개 기간에는 기본 기능과 확장판을 모두 무료로 씁니다.",
  crumbs: [["시작하기", "/start"]],
  body: `
<section class="hero sub"><div class="wrap"><p class="kicker">시작하기</p><h1>세 단계면 됩니다</h1><p class="lead">카드 등록 없이 시작합니다. 가입하면 바로 워크스페이스가 열리고, 무료 공개 기간에는 모든 기능을 무료로 씁니다.</p></div></section>
<section class="sec"><div class="wrap">
  <ol class="steps">
    <li><div><b>회원가입</b><p>아래 ‘회원가입 하러 가기’를 누르면 가입 화면이 바로 열립니다. 워크스페이스 이름, 이름, 아이디, 비밀번호, 연락처를 적습니다. 사업자 정보는 묻지 않습니다.</p></div></li>
    <li><div><b>바로 시작</b><p>가입하면 워크스페이스가 바로 열립니다. 어느 기기에서든 같은 아이디로 로그인할 수 있습니다. 매장이나 온라인 판매를 한다면 왼쪽 메뉴의 ‘확장판’에서 마이스토어·마이셀러를 켭니다.</p></div></li>
    <li><div><b>첫 데이터</b><p>프로젝트 하나, 매장 하나, 또는 거래처 하나만 넣어 보세요. ‘오늘’ 화면이 채워지기 시작합니다. 쓰다가 막히면 앱의 ‘문의’로 알려 주세요.</p></div></li>
  </ol>
  <div class="cta"><a class="btn primary" href="/app/#signup">회원가입 하러 가기</a><a class="btn" href="/app/">이미 계정이 있어요</a></div>
  <p class="muted small"><a class="text-link" href="/guide#이용-흐름">이용 흐름 자세히 →</a></p>
  <p class="muted small">팀원으로 합류하려면 관리자가 보낸 초대 링크를 여세요. 초대 링크 없이 가입하면 새 워크스페이스가 만들어집니다.</p>
</div></section>`,
});

// ---------- 약관 · 개인정보 ----------
// 표: 폰에서는 행마다 카드로 쌓입니다 (가이드 표와 같은 방식)
function ltable(heads, rows) {
  const two = heads.length <= 2;
  return `<div class="table-wrap stack-wrap"><table class="stack${two ? " two-col" : ""}"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td data-label="${esc(heads[i])}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
const TERMS_ON = { posted: "2026년 11월 2일", from: "2026년 11월 9일" };
const PRIVACY_ON = { posted: "2026년 11월 2일", from: "2026년 11월 2일" };

page({
  file: "terms.html", active: "",
  title: "이용약관 — 마이웍스", desc: "마이웍스 서비스 이용약관 — 가입과 계정, 무료 공개 기간과 요금, 해지와 환불, 데이터와 책임 범위.",
  crumbs: [["이용약관", "/terms"]], priority: "0.3",
  body: `
<section class="hero sub"><div class="wrap"><p class="kicker">이용약관</p><h1>마이웍스 이용약관</h1><p class="lead">공고일 ${TERMS_ON.posted} · 시행일 ${TERMS_ON.from}</p></div></section>
<section class="sec"><div class="wrap doc legal">
<h2>제1조 (목적)</h2>
<p>이 약관은 ${BIZ.name}(이하 “회사”)가 운영하는 마이웍스(${BIZ.host}, 이하 “서비스”)를 이용하는 조건과 절차, 회사와 이용자의 권리·의무와 책임을 정합니다.</p>

<h2>제2조 (용어)</h2>
<ol>
<li>“이용자”는 이 약관에 따라 계정을 만들어 서비스를 쓰는 사람입니다.</li>
<li>“워크스페이스”는 이용자가 개설해 데이터를 보관하고 구성원을 초대하는 단위입니다. 워크스페이스끼리는 데이터가 분리되어 서로 보이지 않습니다.</li>
<li>“워크스페이스 관리자”는 워크스페이스를 개설했거나 관리자 역할을 받은 이용자, “구성원”은 관리자가 초대·승인해 함께 쓰는 이용자(직원·현장 근무자·시설 담당·협력사 등)입니다.</li>
<li>“이용자 데이터”는 이용자가 서비스에 입력하거나 올린 업무·일정·거래·재무·연락처·예약·주문 정보 등 모든 데이터입니다.</li>
<li>“상대방”은 계정 없이 확인 링크로 견적·납품·청구 내용을 확인하고 응답하는 고객·거래처 등입니다.</li>
<li>“유료 서비스”는 프로 등급, 분야 서비스(모듈), 추가 좌석처럼 요금을 내고 쓰는 기능입니다.</li>
</ol>

<h2>제3조 (약관의 게시와 변경)</h2>
<ol>
<li>회사는 이 약관을 홈페이지 첫 화면 아래와 가입 화면에서 볼 수 있게 둡니다.</li>
<li>회사는 관련 법령을 어기지 않는 범위에서 약관을 바꿀 수 있습니다. 바꿀 때는 바뀌는 내용과 시행일을 시행 7일 전부터 홈페이지 공지와 앱 공지로 알리고, 이용자에게 불리한 변경은 30일 전부터 알리며 등록된 연락처로도 따로 알립니다.</li>
<li>이용자는 바뀐 약관에 동의하지 않으면 시행일 전까지 이용계약을 해지할 수 있습니다. 회사가 “시행일까지 거부 의사를 밝히지 않으면 동의한 것으로 본다”는 뜻을 함께 알렸는데도 이용자가 거부 의사를 밝히지 않으면 바뀐 약관에 동의한 것으로 봅니다.</li>
</ol>

<h2>제4조 (이용계약의 성립)</h2>
<ol>
<li>이용계약은 가입하려는 사람이 이 약관에 동의하고 가입을 신청한 뒤 회사가 승인하면 성립합니다. 회사가 발급한 베타 코드를 넣었거나 회사가 가입 방식을 ‘자동 개설’로 정한 기간에는 신청과 동시에 승인한 것으로 봅니다.</li>
<li>초대 링크로 기존 워크스페이스에 합류하는 경우에는 그 워크스페이스 관리자의 승인으로 이용계약이 성립합니다.</li>
<li>회사는 다음에 해당하는 신청은 승인하지 않거나 나중에 이용계약을 해지할 수 있습니다.
<ul><li>다른 사람의 이름·연락처를 쓰거나 내용을 사실과 다르게 적은 경우</li><li>만 14세 미만인 경우</li><li>이 약관 위반으로 이용이 제한된 적이 있는 사람이 다시 신청한 경우</li><li>서비스 운영에 필요한 설비에 여유가 없거나 기술상 제공이 어려운 경우(이때는 승인을 미룰 수 있습니다)</li></ul></li>
</ol>

<h2>제5조 (계정 관리)</h2>
<ol>
<li>이용자는 아이디와 비밀번호를 스스로 관리하며, 다른 사람에게 넘기거나 빌려주지 않습니다.</li>
<li>계정이 도용되었거나 그럴 염려가 있으면 바로 비밀번호를 바꾸고 회사나 워크스페이스 관리자에게 알립니다.</li>
<li>워크스페이스 관리자는 구성원의 계정 발급·역할·비활성화·삭제를 관리하며, 퇴사·계약 종료 등으로 권한이 필요 없어진 구성원의 접근을 바로 막을 책임이 있습니다.</li>
</ol>

<h2>제6조 (서비스의 내용)</h2>
<ol>
<li>회사는 다음 기능을 웹으로 제공합니다. 오늘 할 일과 결정할 것, 플랜, 프로젝트·매장·업무 관리, 사람(구성원·연락처) 관리, 재무 기록, 확인 링크, AI 접속(토큰·MCP), 데이터 가져오기·내보내기, 그리고 프로 등급에서 켜는 분야 서비스(스페이스·아웃소싱·커머스 등).</li>
<li>등급별로 쓸 수 있는 기능과 한도는 가격 페이지(${BIZ.host}/pricing)에 게시합니다.</li>
</ol>

<h2>제7조 (베타 서비스)</h2>
<ol>
<li>회사는 정식 오픈 전 일정 기간 동안 베타로 서비스를 제공할 수 있습니다. 베타 기간에는 요금을 받지 않거나 할인할 수 있고, 기능·화면·이름이 자주 바뀔 수 있습니다.</li>
<li>회사는 베타 기간에도 이용자 데이터를 보존하고 내려받을 수 있게 합니다. 기능을 없앨 때는 그 기능의 데이터를 내려받을 수 있게 미리 알립니다.</li>
<li>베타 참여자에게 약속한 혜택(가격 고정 등)은 약속한 기간 동안 지킵니다.</li>
</ol>

<h2>제8조 (서비스의 변경과 중단)</h2>
<ol>
<li>회사는 더 나은 서비스를 위해 기능을 바꾸거나 추가할 수 있습니다. 이용자의 이용에 큰 영향을 주는 변경은 7일 전에 공지합니다.</li>
<li>회사는 설비 점검·교체, 장애, 회사가 이용하는 클라우드(Cloudflare 등)의 장애, 천재지변처럼 어쩔 수 없는 사유가 있으면 서비스를 일시 중단할 수 있습니다. 미리 알 수 있는 중단은 미리 공지하고, 갑작스러운 중단은 끝난 뒤 알립니다.</li>
<li>회사가 서비스 전체를 종료할 때는 30일 전에 공지하고, 그 기간 동안 이용자가 데이터를 내려받을 수 있게 합니다. 유료 서비스의 남은 기간 요금은 돌려드립니다.</li>
</ol>

<h2>제9조 (요금과 결제)</h2>
<ol>
<li>베이직 등급은 무료입니다. 유료 서비스의 요금, 결제 주기, 결제 방법은 가격 페이지와 결제 화면에 게시합니다.</li>
<li>회사는 요금을 바꿀 때 시행 30일 전에 공지합니다. 이미 결제한 기간에는 바뀐 요금을 적용하지 않습니다.</li>
<li>결제가 확인되면 회사는 결제한 이용 기간만큼 유료 서비스를 제공하고, 요청하면 세금계산서나 현금영수증을 발행합니다.</li>
<li>이용 기간이 끝나고 결제가 이어지지 않으면 워크스페이스는 베이직 규칙으로 돌아갑니다. 이때도 데이터는 지우지 않으며, 다시 결제하면 그대로 이어서 씁니다.</li>
</ol>

<h2>제10조 (청약철회·해지·환불)</h2>
<ol>
<li>이용자는 결제한 날부터 7일 안에 유료 기능을 쓰지 않았다면 청약을 철회하고 전액 환불받을 수 있습니다.</li>
<li>월 단위 결제는 언제든 해지할 수 있습니다. 해지하면 다음 결제일부터 요금을 청구하지 않으며, 이미 결제한 달은 그 달이 끝날 때까지 씁니다.</li>
<li>연 단위 결제를 중간에 해지하면, 결제 금액에서 이미 쓴 개월 수만큼을 월 단위 정가로 계산해 빼고 남은 금액을 돌려드립니다. 한 달을 다 쓰지 않았어도 시작한 달은 쓴 것으로 봅니다.</li>
<li>회사 잘못으로 유료 서비스를 연속 4시간 이상 쓰지 못했거나 한 달에 합쳐 12시간 이상 쓰지 못했다면, 이용자가 요청하는 대로 그 시간의 세 배만큼 이용 기간을 늘리거나 그에 해당하는 요금을 돌려드립니다.</li>
<li>환불은 요청을 받은 날부터 3영업일 안에 처리하며, 결제한 수단으로 돌려드리는 것을 원칙으로 합니다.</li>
</ol>

<h2>제11조 (이용자 데이터)</h2>
<ol>
<li>이용자 데이터는 그 워크스페이스의 것입니다. 회사는 서비스 제공, 장애 대응, 이용자의 요청 처리, 법령상 의무 이행 외의 목적으로 이용자 데이터를 열람·이용·제공하지 않습니다.</li>
<li>회사의 운영 화면(총괄관리)에서도 워크스페이스의 업무 내용은 보이지 않으며, 계정 목록과 기록의 개수만 보입니다.</li>
<li>회사는 이용자 데이터를 인공지능 모델 학습에 쓰거나 다른 회사에 학습용으로 제공하지 않습니다.</li>
<li>이용자 데이터에 들어 있는 고객·거래처·예약자·주문 수령인·근무자 등 다른 사람의 개인정보는 그 워크스페이스를 운영하는 이용자(사업자)가 개인정보처리자이고, 회사는 그 처리를 위탁받은 수탁자입니다. 이용자는 이런 정보를 법령에 맞게 수집하고 필요한 고지·동의를 거쳐 입력해야 합니다. 회사는 수탁자로서 위탁받은 목적 밖에서 그 정보를 쓰지 않고, 개인정보처리방침에 적은 보호조치와 재위탁(국외 이전 포함)의 범위를 지킵니다.</li>
<li>워크스페이스 관리자는 언제든 연동·데이터 메뉴에서 이용자 데이터 전체를 파일로 내려받을 수 있습니다.</li>
</ol>

<h2>제12조 (확인 링크와 상대방)</h2>
<ol>
<li>이용자는 확인 링크로 상대방에게 견적·납품·청구 내용을 보여 주고 승인·수정 요청·확인을 받을 수 있습니다. 링크를 받은 사람은 계정 없이 그 내용을 볼 수 있으므로, 링크를 누구에게 보낼지는 이용자가 정하고 책임집니다.</li>
<li>확인 링크는 이용자가 정한 기간이 지나면 열리지 않습니다.</li>
</ol>

<h2>제13조 (외부 AI 연결)</h2>
<ol>
<li>이용자는 AI 접속 메뉴에서 토큰을 발급해 외부 AI 서비스(예: Claude)가 이용자 데이터를 읽거나 업무를 제안하게 할 수 있습니다. 쓰기 권한 토큰의 제안은 이용자가 승인해야 반영됩니다.</li>
<li>토큰으로 외부 AI 서비스에 전달된 데이터는 그 서비스의 약관과 개인정보 정책에 따라 처리됩니다. 토큰을 어떤 서비스에 연결할지는 이용자가 정하며, 필요 없어진 토큰은 이용자가 바로 회수해야 합니다.</li>
</ol>

<h2>제14조 (이용자의 의무와 금지 행위)</h2>
<p>이용자는 다음 행위를 하지 않습니다.</p>
<ul>
<li>다른 사람의 계정이나 개인정보를 몰래 쓰는 행위</li>
<li>법령에 어긋나거나 다른 사람의 권리를 침해하는 정보를 입력·전송하는 행위</li>
<li>받는 사람이 동의하지 않은 광고성 정보를 확인 링크 등으로 보내는 행위</li>
<li>서비스를 역설계하거나, 자동화 도구로 과도하게 요청해 운영을 방해하거나, 보안 장치를 우회하는 행위</li>
<li>서비스를 그대로 복제·재판매하거나 회사의 허락 없이 영리 목적으로 제공하는 행위</li>
</ul>

<h2>제15조 (이용 제한)</h2>
<ol>
<li>회사는 이용자가 제14조를 어기면 경고, 일시 이용 중지, 이용계약 해지 순으로 이용을 제한할 수 있습니다. 위반이 무겁거나 다른 이용자에게 피해가 번질 염려가 있으면 바로 중지할 수 있습니다.</li>
<li>회사는 이용을 제한하기 전에 사유와 기간을 알리고 이의를 말할 기회를 줍니다. 급한 경우에는 제한한 뒤 바로 알립니다.</li>
</ol>

<h2>제16조 (해지와 데이터 삭제)</h2>
<ol>
<li>워크스페이스 관리자는 언제든 앱의 ‘문의’나 이메일(${BIZ.email})로 워크스페이스 해지를 요청할 수 있습니다. 구성원은 소속 워크스페이스 관리자에게 계정 삭제를 요청하며, 관리자가 응하지 않으면 회사에 직접 요청할 수 있습니다.</li>
<li>회사는 해지 요청을 받으면 본인 확인 뒤 데이터를 내려받을 기회를 안내하고, 요청한 날부터 7일 안에 워크스페이스의 계정과 이용자 데이터를 삭제합니다. 바로 삭제를 원하면 그렇게 합니다. 삭제한 데이터는 되살릴 수 없습니다.</li>
<li>장애 복구용 시점 사본에 남은 데이터는 최대 30일 안에 자동으로 지워집니다. 법령에 따라 보관해야 하는 결제·세금계산서·분쟁 처리 기록은 개인정보처리방침에 적은 기간 동안 따로 보관합니다.</li>
</ol>

<h2>제17조 (회사의 의무)</h2>
<ol>
<li>회사는 서비스를 안정적으로 제공하고, 장애가 생기면 지체 없이 복구합니다.</li>
<li>회사는 개인정보처리방침에 따라 이용자의 개인정보를 보호합니다.</li>
<li>회사는 이용자의 문의와 불만을 영업일 기준 2일 안에 답하고, 처리에 시간이 걸리면 그 사유와 일정을 알립니다.</li>
</ol>

<h2>제18조 (손해배상과 책임의 범위)</h2>
<ol>
<li>회사나 이용자가 이 약관을 어겨 상대에게 손해를 끼치면 그 손해를 배상합니다.</li>
<li>회사는 다음의 경우 책임지지 않습니다. 다만 회사의 고의 또는 중대한 과실이 있으면 그렇지 않습니다.
<ul><li>천재지변이나 이에 준하는 사유, 회사가 통제할 수 없는 통신·클라우드 사업자의 장애로 서비스를 제공하지 못한 경우</li><li>이용자의 계정 관리 소홀이나 이용자가 연결한 외부 서비스 때문에 생긴 손해</li><li>무료로 제공하는 기능을 쓰다 생긴 손해</li></ul></li>
<li>서비스가 보여 주는 예상 세금·일정·법령 안내는 참고용 추정치이며 세무 신고·대리·상담이나 법률 자문이 아닙니다. 세무와 법률 판단은 이용자와 이용자가 정한 전문가가 합니다.</li>
</ol>

<h2>제19조 (알림)</h2>
<p>회사는 이용자에게 알릴 일이 있으면 앱 공지, 홈페이지 공지, 가입 때 적은 연락처 중 알맞은 방법을 씁니다. 모든 이용자에게 알릴 일은 7일 이상 홈페이지에 공지하는 것으로 개별 알림을 갈음할 수 있습니다. 다만 이용자에게 중대한 영향이 있는 일은 개별로 알립니다.</p>

<h2>제20조 (분쟁 해결)</h2>
<ol>
<li>회사와 이용자는 분쟁이 생기면 먼저 성실히 협의합니다.</li>
<li>이 약관은 대한민국 법을 따르며, 소송이 필요하면 민사소송법에 따른 관할 법원에서 다룹니다.</li>
</ol>

<h2>부칙</h2>
<p>이 약관은 ${TERMS_ON.from}부터 시행합니다. 시행일 전에 가입한 이용자에게도 시행일부터 적용합니다.</p>
<p class="muted small">${BIZ.name} · 대표 ${BIZ.ceo} · ${BIZ.addr} · ${BIZ.tel} · ${BIZ.email}</p>
</div></section>`,
});

page({
  file: "privacy.html", active: "",
  title: "개인정보처리방침 — 마이웍스", desc: "마이웍스 개인정보처리방침 — 처리 항목, 보유 기간, 처리 위탁과 국외 이전, 이용자의 권리.",
  crumbs: [["개인정보처리방침", "/privacy"]], priority: "0.3",
  body: `
<section class="hero sub"><div class="wrap"><p class="kicker">개인정보처리방침</p><h1>마이웍스 개인정보처리방침</h1><p class="lead">공개일 ${PRIVACY_ON.posted} · 시행일 ${PRIVACY_ON.from}<br>변경 공지 ${PRIVACY_NEXT.posted} · 변경 시행 ${PRIVACY_NEXT.from}</p></div></section>
<section class="sec"><div class="wrap doc legal">
<p>${BIZ.name}(이하 “회사”)는 마이웍스(${BIZ.host}, 이하 “서비스”)를 운영하면서 「개인정보 보호법」에 따라 이용자의 개인정보를 처리합니다. 이 방침은 회사가 어떤 개인정보를 왜, 얼마나 오래 처리하는지, 누구에게 맡기고 어느 나라로 옮기는지, 이용자가 어떻게 권리를 행사하는지 알려 드립니다.</p>
<blockquote><p><b>요약</b> — 회사는 서비스에 꼭 필요한 정보만 받습니다. 데이터는 Cloudflare의 클라우드에 보관되며(국외 이전), 광고나 AI 학습에 쓰지 않고, 다른 회사에 팔거나 넘기지 않습니다. 워크스페이스에 입력한 고객 정보는 그 워크스페이스를 운영하는 사업자의 것이며 회사는 보관과 전송만 맡습니다.</p></blockquote>
<blockquote class="pv-change"><p><b>변경 안내</b> — ${PRIVACY_NEXT.posted}에 공지하고 ${PRIVACY_NEXT.from}부터 시행합니다. 알림, 문자·알림톡, 홈택스 자동 수집 기능을 더하면서 아래 내용을 추가합니다. 본문에서 ${NEXT} 표시가 붙은 곳이 추가되는 부분입니다.</p>
<ul>
<li>1번 — 휴대폰 알림을 켠 기기의 푸시 수신 정보, 알림 내역, 홈택스 자동 수집에 쓰는 사업자 정보, 미디어킷 협업 문의에서 받는 항목, 마이에듀 보호자 페이지에서 받는 항목(2026년 11월 21일 덧붙임)</li>
<li>2번·6번 — 이용자가 자기 발송 계정(솔라피)으로 보내는 문자·알림톡과 발송 기록</li>
<li>2번 — 마이에듀에 입력하는 만 14세 미만 학생의 정보와 보호자 페이지로 내보내는 범위(2026년 11월 21일 덧붙임)</li>
<li>3번 — 알림 내역, 푸시 수신 정보, 문자·알림톡 발송 기록, 연결 정보의 보유 기간</li>
<li>5번 — 홈택스 자동 수집을 쓰는 워크스페이스에 한해 ㈜링크허브(팝빌)를 수탁자로 추가</li>
<li>10번 — 앱이 기기에 보관하는 화면 파일(서비스 워커)과 알림 수신</li>
</ul>
<p>휴대폰 푸시 알림과 홈택스 자동 수집은 시행일 전에는 열지 않습니다. 앱 안 알림함의 알림 내역, 문자·알림톡 발송 기록, 미디어킷 협업 문의, 마이에듀의 학생 정보와 보호자 페이지 응답은 지금 방침의 1번(서비스 이용 중 만들어지는 정보), 2번(위탁받아 처리하는 업무 데이터), 6번(이용자의 지시에 따른 전송)에 해당하는 처리여서 시행일 전에도 그에 따라 처리합니다.</p></blockquote>

<h2>1. 처리하는 개인정보와 목적</h2>
${ltable(["구분", "항목", "목적", "근거"], [
  ["새 워크스페이스 가입", "필수: 워크스페이스 이름, 이름, 아이디, 비밀번호, 연락처(휴대폰 또는 이메일)<br>선택: 가입 목적, 베타 코드", "가입 확인과 승인, 본인 확인, 승인·이용 안내, 계정 관리", "계약 체결·이행 (법 제15조 제1항 제4호)"],
  ["초대받아 합류", "필수: 초대 코드, 이름, 아이디, 비밀번호<br>선택: 연락처", "합류 요청과 승인, 계정 관리", "계약 체결·이행"],
  ["서비스 이용 중 만들어지는 정보", `로그인 일시, 마지막 접속 일시, 로그인 실패 횟수, 로그인 유지 정보(세션), 활동 기록(누가 언제 무엇을 바꿨는지), AI 토큰 이름·사용 일시, 약관 동의 일시<br>${NEXT} 알림 내역(제목, 내용, 받은 일시, 읽은 일시), 알림 설정(받을 종류, 방해 금지 시간, 아침 요약 시각)`, "서비스 제공, 부정 이용 방지, 장애 대응, 분쟁 확인", "계약 이행, 정당한 이익 (제15조 제1항 제6호)"],
  [`휴대폰 알림을 켠 기기 ${NEXT}`, "브라우저가 발급한 푸시 수신 주소와 암호화 키, 브라우저 종류, 등록 일시", "이용자가 알림을 켠 기기로 알림 전달", "계약 이행 (이용자가 기기에서 직접 켠 때에만 처리)"],
  ["문의", "문의 종류·내용, 문의한 화면 위치, 브라우저 정보<br>선택: 연락받을 곳", "문의 확인과 답변, 오류 수정", "계약 이행"],
  ["유료 이용", "입금자명, 입금일, 금액, 결제 방법, 이용 기간<br>세금계산서 발행 시: 상호, 사업자등록번호, 대표자 이름, 세금계산서 받을 이메일", "요금 정산, 세금계산서 발행, 환불", "계약 이행, 법령상 의무 (제15조 제1항 제2호)"],
  ["확인 링크로 응답한 상대방", `응답할 때 적은 이름, 메모, 응답 일시<br>${NEXT} 미디어킷 협업 문의: 이름, 회사 이름, 이메일 또는 전화번호, 예산, 문의 내용<br>${NEXT} 마이에듀 보호자 페이지: 결석·늦음을 미리 알리거나 수강료를 보냈다고 알리거나 글을 남길 때 적은 이름, 날짜, 내용`, "견적 승인·수정 요청·협업 문의·결석 알림 등 응답 기록을 이용자에게 전달", "이용자(사업자)의 위탁"],
  [`홈택스 자동 수집을 쓰는 워크스페이스 ${NEXT}`, "사업자등록번호, 상호, 대표자 이름, 사업장 주소, 업태·종목, 담당자 이름·이메일·전화번호, 수집 서비스(팝빌) 아이디, 홈택스 부서사용자 아이디<br>홈택스에서 가져온 세금계산서·현금영수증 내역(거래처 상호·사업자등록번호, 금액, 날짜, 승인번호)", "홈택스 증빙 자동 수집", "계약 이행, 이용자의 동의 (연결할 때 화면에서 받습니다)"],
])}
<p>회사 서버는 접속 IP 주소를 저장하지 않습니다. 다만 서비스가 동작하는 Cloudflare 네트워크가 요청을 전달하고 공격을 막는 과정에서 IP 주소와 브라우저 정보를 처리합니다. 회사는 만 14세 미만 아동의 가입을 받지 않으며, 주민등록번호와 같은 고유식별정보나 민감정보를 요구하지 않습니다.</p>

<h2>2. 이용자가 입력하는 업무 데이터 (위탁받아 처리하는 정보)</h2>
<p>이용자는 워크스페이스에 고객·거래처 연락처, 예약자 이름·연락처, 주문 수령인 이름·전화·주소, 근무자 정보 같은 다른 사람의 개인정보를 입력할 수 있습니다. 이 정보는 워크스페이스를 운영하는 이용자(사업자)가 개인정보처리자이고, 회사는 그 사업자에게서 보관·전송을 위탁받은 수탁자입니다.</p>
<ul>
<li>회사는 이 정보를 위탁받은 목적(서비스 제공) 밖에서 쓰지 않으며, 운영 화면에서도 내용을 볼 수 없게 만들었습니다.</li>
<li>현장 근무자·협력사 같은 구성원 기기로는 역할에 필요한 범위만 전송합니다. 예를 들어 근무자에게는 예약자 연락처·금액이 가지 않습니다.</li>
<li>이 정보의 주인(고객 등)이 열람·정정·삭제를 원하면 해당 사업자에게 요청해 주세요. 회사에 요청이 오면 그 사업자에게 바로 전달하고 처리에 협조합니다.</li>
<li>이 정보도 아래 4번의 국외 이전(Cloudflare 보관)과 3번의 보유 기간 원칙을 따릅니다.</li>
<li>${NEXT} 문자·알림톡: 이용자가 연동·데이터 메뉴에서 자기 문자 발송 계정(솔라피)을 연결하면, 보낼 때마다 받는 사람의 휴대폰 번호와 문자 내용이 그 계정으로 전송됩니다. 발송 계정은 이용자가 발송 업체와 직접 계약한 것이며 회사는 이용자의 지시에 따라 전송만 합니다. 보낸 기록(받는 번호와 이름, 내용, 접수 결과)은 워크스페이스의 업무 데이터로 보관합니다. 발송 계정의 연결 키는 암호화해 보관하고 화면에 다시 보여 주지 않으며, 백업 파일에도 넣지 않습니다.</li>
<li>${NEXT} 마이에듀: 학원·교습소·과외를 하는 이용자가 입력하는 학생 정보에는 만 14세 미만 아동의 정보가 들어갈 수 있습니다. 이때 법정대리인(보호자)의 동의를 받는 일은 개인정보처리자인 그 이용자가 하며, 앱은 학생마다 동의 받은 날과 방법을 적는 칸을 두고 기록이 없는 학생을 알려 줍니다. 학생마다 만드는 보호자 페이지에는 시간표·출결·진도·과제·수강료·영수증처럼 이용자가 보이기로 고른 것만 나가고, 학생과 보호자의 연락처, 상담 기록, 학습 메모는 나가지 않습니다. 학생이 그만두면 보호자 페이지 주소는 닫힙니다.</li>
<li>${NEXT} 홈택스 자동 수집: 이용자가 등록한 홈택스 부서사용자(조회 전용) 비밀번호는 수집 서비스에 등록하는 데에만 쓰고 회사 서버에는 저장하지 않습니다. 가져온 증빙은 워크스페이스의 업무 데이터로 보관합니다.</li>
</ul>

<h2>3. 보유 기간과 파기</h2>
${ltable(["정보", "보유 기간"], [
  ["계정 정보", "계정 삭제 또는 워크스페이스 해지 때 지체 없이 파기"],
  ["워크스페이스의 업무 데이터", "해지 요청을 받은 날부터 7일 안에 파기 (바로 삭제를 원하면 즉시)"],
  ["반려된 가입 신청", "신청한 날부터 30일이 지나면 파기"],
  ["로그인 유지 정보(세션)", "로그아웃하거나 30일 동안 쓰지 않으면 파기"],
  ["문의 기록", "처리를 마친 날부터 3년 (「전자상거래 등에서의 소비자보호에 관한 법률」의 소비자 불만·분쟁 처리 기록)"],
  ["결제·환불 기록", "5년 (「전자상거래 등에서의 소비자보호에 관한 법률」의 대금 결제 기록)"],
  ["세금계산서 등 거래 증빙", "5년 (「국세기본법」, 「법인세법」)"],
  [`알림 내역 ${NEXT}`, "받은 날부터 45일이 지나면 자동 삭제"],
  [`푸시 수신 정보 ${NEXT}`, "기기에서 알림을 끄거나 로그아웃하면 바로 파기. 비밀번호를 바꾸거나 계정이 비활성화·삭제될 때도 파기. 브라우저가 폐기한 수신 주소와 전달에 열 번 연속 실패한 기기도 파기"],
  [`문자·알림톡 발송 기록 ${NEXT}`, "보낸 날부터 1년이 지나면 자동 삭제"],
  [`발송 계정·홈택스 수집 연결 정보 ${NEXT}`, "연결을 끊거나 워크스페이스를 해지하면 바로 파기. 이때 수집 서비스에 등록한 홈택스 부서사용자 정보도 함께 지웁니다. 수집 서비스(팝빌) 회원 탈퇴는 팝빌에 따로 요청해야 합니다"],
  ["장애 복구용 시점 사본 (Cloudflare D1)", "최대 30일이 지나면 자동 삭제"],
  ["회사가 보관하는 전체 백업 파일", "만든 날부터 1년 안에 삭제"],
])}
<p>파기할 때는 데이터베이스에서 복구할 수 없게 지우고, 백업 파일은 파일째 삭제합니다. 법령 때문에 보관하는 기록은 다른 정보와 분리해 그 목적으로만 씁니다.</p>

<h2>4. 개인정보의 국외 이전</h2>
<p>회사는 서비스를 클라우드에서 운영하기 때문에 이용자의 개인정보를 해외 사업자의 시설에 보관·처리하도록 맡깁니다. 이는 이용자와 맺은 서비스 계약을 이행하는 데 필요한 처리위탁·보관이므로, 「개인정보 보호법」 제28조의8 제1항 제3호 가목에 따라 아래 사항을 이 방침에 공개하는 것으로 별도 동의를 갈음합니다.</p>
<h3>① Cloudflare, Inc. — 서버·데이터베이스</h3>
${ltable(["항목", "내용"], [
  ["이전받는 자", "Cloudflare, Inc. (101 Townsend St., San Francisco, CA 94107, USA)<br>개인정보 문의: privacyquestions@cloudflare.com"],
  ["이전되는 국가", "미국(본사), 그리고 Cloudflare 데이터센터가 있는 국가. 데이터베이스의 기본 저장 위치는 아시아·태평양 지역이며 정확한 도시는 Cloudflare가 지연 시간을 기준으로 정합니다. 이용자의 요청은 가까운 Cloudflare 데이터센터(대한민국 포함)를 거쳐 전달됩니다."],
  ["이전되는 항목", "1번의 모든 항목, 2번의 업무 데이터, 접속 IP 주소·브라우저 정보(전송·보안 처리)"],
  ["이전 시기와 방법", "서비스를 이용할 때마다 암호화된 통신(HTTPS)으로 전송해 보관"],
  ["이용 목적", "서버와 데이터베이스 운영, 데이터 보관과 장애 복구용 사본, 네트워크 전송, 보안(공격 차단)"],
  ["보유·이용 기간", "3번의 보유 기간과 같습니다. 위탁계약이 끝나면 파기합니다. (장애 복구용 시점 사본은 최대 30일)"],
])}
<h3>② Google LLC — 이메일 문의 수신</h3>
${ltable(["항목", "내용"], [
  ["이전받는 자", "Google LLC (1600 Amphitheatre Parkway, Mountain View, CA 94043, USA)<br>개인정보 문의: googlekrsupport@google.com"],
  ["이전되는 국가", "미국 등 Google 데이터센터가 있는 국가"],
  ["이전되는 항목", `회사 이메일(${BIZ.email})로 보낸 이메일 주소, 이름, 문의 내용`],
  ["이전 시기와 방법", "이용자가 이메일을 보낼 때 정보통신망으로 전송"],
  ["이용 목적", "이메일 문의 접수와 답변"],
  ["보유·이용 기간", "문의 처리를 마친 날부터 3년"],
])}
<h3>③ 국외 이전을 거부하는 방법과 그 효과</h3>
<p>국외 이전을 원하지 않으면 가입하지 않거나, 이미 가입했다면 앱의 ‘문의’나 개인정보 보호책임자 이메일로 계정 삭제(탈퇴)를 요청해 거부할 수 있습니다. 이메일 대신 앱의 ‘문의’를 쓰면 Google로는 이전되지 않습니다. 다만 Cloudflare 보관은 서비스를 제공하는 데 꼭 필요하므로, 이를 거부하면 서비스를 이용할 수 없습니다.</p>

<h2>5. 처리 위탁</h2>
${ltable(["수탁자", "맡기는 업무"], [
  ["Cloudflare, Inc.", "서버·데이터베이스 운영, 데이터 보관, 네트워크 전송과 보안"],
  ["Google LLC", "이메일 문의 수신(Gmail)"],
  [`주식회사 링크허브 (팝빌) ${NEXT}`, "홈택스 전자세금계산서·현금영수증 내역 수집. 홈택스 자동 수집을 연결한 워크스페이스의 정보만 맡기며, 국내에서 처리합니다"],
])}
<p>회사는 위탁계약에서 목적 밖 처리 금지, 안전조치, 재위탁 제한, 관리·감독, 손해배상 책임을 정하고 수탁자가 이를 지키는지 확인합니다. 결제 대행처럼 새로 위탁하게 되면, 그 기능을 시작하기 전에 이 방침을 고쳐 공지합니다.</p>
<p>${NEXT} 휴대폰 푸시 알림은 이용자의 브라우저를 만든 회사(Google, Apple, Mozilla, Microsoft)가 운영하는 푸시 전달 서버를 거쳐 기기에 도착합니다. 알림 내용은 받는 기기만 풀 수 있게 암호화해 보내므로 전달 서버는 내용을 볼 수 없습니다. 문자·알림톡은 회사가 위탁하는 것이 아니라 이용자가 직접 계약한 발송 계정으로 보내는 것입니다(2번, 6번).</p>

<h2>6. 제3자 제공</h2>
<p>회사는 이용자의 개인정보를 제3자에게 제공하지 않습니다. 법령에 특별한 규정이 있거나 수사기관이 법령에 정한 절차에 따라 요구하는 경우는 예외입니다. 이용자가 직접 확인 링크를 보내거나 외부 AI 서비스에 토큰을 연결해 데이터를 넘기는 것, 자기 발송 계정으로 문자·알림톡을 보내는 것은 이용자의 지시에 따른 전송이며, 받는 쪽의 처리는 그 서비스의 정책을 따릅니다.</p>

<h2>7. 인공지능과 자동화된 결정</h2>
<ul>
<li>회사는 인공지능 모델을 직접 운영하지 않으며, 이용자의 데이터를 인공지능 학습에 쓰거나 학습용으로 제공하지 않습니다.</li>
<li>이용자가 AI 접속 메뉴로 연결한 외부 AI(예: Claude)는 이용자가 발급한 토큰의 범위 안에서만 데이터를 읽고, 쓰기 제안은 이용자가 승인해야 반영됩니다.</li>
<li>회사는 개인정보를 이용해 이용자에게 법적 효과나 중대한 영향을 주는 자동화된 결정을 하지 않습니다.</li>
</ul>

<h2>8. 이용자의 권리와 행사 방법</h2>
<ol>
<li>이용자는 언제든 자신의 개인정보를 열람·정정·삭제하거나 처리 정지를 요구할 수 있고, 동의한 처리에 대해서는 동의를 철회할 수 있습니다.</li>
<li>비밀번호는 앱의 설정에서 직접 바꾸고, 이름·연락처 같은 구성원 정보는 워크스페이스 관리자가 사람 메뉴에서 고칩니다. 워크스페이스 관리자는 연동·데이터 메뉴에서 데이터 전체를 내려받을 수 있습니다.</li>
<li>그 밖의 요청은 앱의 ‘문의’, 이메일(${BIZ.email}), 전화(${BIZ.tel})로 하시면 본인 확인 뒤 10일 안에 처리하고 결과를 알려 드립니다. 법령에 따라 요청을 거절하거나 미룰 때는 그 사유와 이의를 제기하는 방법을 함께 알려 드립니다.</li>
<li>법정대리인이나 위임을 받은 사람도 요청할 수 있으며, 이때는 위임장을 내야 합니다.</li>
</ol>

<h2>9. 안전성 확보 조치</h2>
<ul>
<li>관리: 개인정보 보호책임자를 두고, 운영자 계정도 워크스페이스의 업무 내용을 볼 수 없게 했으며, 운영 작업은 기록으로 남깁니다.</li>
<li>기술: 비밀번호와 AI 토큰은 복원할 수 없는 해시(PBKDF2)로만 저장합니다. 모든 통신은 HTTPS로 암호화합니다. 역할마다 서버가 보내는 정보의 범위를 제한합니다. 로그인을 10번 연속 실패하면 10분간 잠그고, 30일 동안 쓰지 않은 로그인은 끝냅니다.</li>
<li>물리: 데이터는 ISO/IEC 27001, SOC 2 인증을 받은 Cloudflare 데이터센터에 보관합니다.</li>
</ul>

<h2>10. 자동 수집 장치</h2>
<p>회사는 쿠키를 쓰지 않고, 광고나 이용 행태 분석을 위한 정보를 모으지 않습니다. 앱은 로그인 유지 정보, 빠른 화면 표시를 위한 데이터 사본, 닫은 공지 목록을 이용자 브라우저의 저장소(localStorage)에 둡니다. 로그아웃하면 지워지며, 브라우저 설정에서 사이트 데이터를 지워도 됩니다(다시 로그인하면 됩니다). 화면 글꼴과 일부 프로그램 파일은 외부 전송망(jsDelivr, Google Fonts, cdnjs)에서 불러오며, 이때 브라우저의 접속 정보가 그 서버에 전달될 수 있습니다. 회사는 이 과정에서 정보를 받지 않습니다.</p>

<p>${NEXT} 앱은 브라우저의 서비스 워커 기능으로 앱 화면 파일을 기기에 보관해 두었다가, 연결이 끊겼을 때 마지막으로 연 화면을 보여 줍니다. 이 파일에는 업무 데이터나 개인정보가 들어 있지 않습니다. 알림을 켠 기기에서는 서비스 워커가 푸시 알림을 받아 보여 주며, 알림은 기기의 브라우저 설정이나 앱의 알림 설정에서 언제든 끌 수 있습니다.</p>

<h2>11. 개인정보 보호책임자</h2>
${ltable(["구분", "내용"], [
  ["개인정보 보호책임자", `${BIZ.ceo} (대표이사)`],
  ["연락처", `${BIZ.email} · ${BIZ.tel}`],
  ["열람 청구 접수", "앱의 ‘문의’ 또는 위 연락처"],
])}

<h2>12. 권익 침해 구제</h2>
<p>개인정보 침해에 대한 상담이나 구제가 필요하면 아래 기관에 문의할 수 있습니다.</p>
<ul>
<li>개인정보분쟁조정위원회: 1833-6972 (www.kopico.go.kr)</li>
<li>개인정보침해신고센터: 118 (privacy.kisa.or.kr)</li>
<li>대검찰청: 1301 (www.spo.go.kr)</li>
<li>경찰청: 182 (ecrm.police.go.kr)</li>
</ul>

<h2>13. 방침의 변경</h2>
<p>이 방침은 ${PRIVACY_ON.from}부터 시행합니다. ${NEXT} 표시가 붙은 내용은 ${PRIVACY_NEXT.posted}에 공지했고 ${PRIVACY_NEXT.from}부터 시행합니다. 내용을 바꿀 때는 시행 7일 전부터 홈페이지와 앱 공지로 알리고, 수집 항목이나 국외 이전처럼 이용자 권리에 중요한 변경은 30일 전부터 알립니다.</p>
</div></section>`,
});

// ---------- 기본 기능 ----------
// ---------- 함께 일하기 ----------
const ROLE_TABLE = [
  ["관리자", "대표, 운영 책임자", "가입한 본인, 또는 초대 링크·아이디 발급", "모든 메뉴와 설정, 구성원·연락처, 금액 기록, 확장판 켜기, AI 자동 반영 설정, 백업·복원", "다른 사람의 플랜"],
  ["직원", "함께 일하는 팀원", "초대 링크, 팀 초대 코드(관리자 승인), 아이디 발급", "참여·담당 프로젝트와 전체 매장, 거래·돈·연락처, 검수 승인, 확인 링크, 본인 AI 토큰", "다른 사람의 플랜"],
  ["협력사", "외주 파트너, 프리랜서, 편집자", "초대 링크(승인 없이 바로 참여)", "초대받은 프로젝트와 배정된 매장, 본인 업무 상태 변경·검수 요청, 점검 기록, 의견", "예산·매출·재무, 연락처, AI 제안, 반복 업무·템플릿, 다른 사람의 플랜·활동 기록"],
  ["현장 근무자", "청소·발송 담당, 강사", "아이디 발급 또는 초대 링크, 휴대폰 로그인", "오늘 청소·시설 신고·오늘 발송·내 수업, 체크리스트와 일 마감 제출", "프로젝트·매장 정보·재무, 다른 사람의 단가, 예약자 이름·연락처·금액, 주문 금액·원가"],
  ["시설 담당", "시설 관리를 맡은 사람", "아이디 발급 또는 초대 링크", "현황·시설 관리·청소 현황, 시설 이슈의 상태·담당·비용·기록", "프로젝트·재무, 예약자 이름·연락처·금액, 다른 사람의 단가"],
  ["링크를 받는 사람", "고객, 거래처, 공급처, 보호자, 브랜드 담당자", "계정 없음 — 확인 링크·공유 링크", "그 링크에 담긴 문서 한 건. 승인·확인·수정 요청만", "연락처, 내부 메모, 다른 업무 정보"],
];
const LINK_TABLE = [
  ["견적 승인", "고객", "승인 · 수정 요청", "거래"],
  ["납품 확인", "고객", "확인 · 수정 요청", "업무 검수"],
  ["청구서 확인", "고객", "확인 · 문의", "거래"],
  ["진행 상황 공유", "고객", "보기만 (열어 본 횟수 확인, 공유 중지)", "프로젝트"],
  ["발주서 확인", "공급처", "확인 · 변경 요청", "마이셀러"],
  ["임금명세서", "근무자", "받았습니다 · 문의합니다", "마이피플"],
  ["협찬 조건 확인서", "브랜드 담당자", "확인 · 수정 요청", "마이크리에이터"],
  ["미디어킷 · 결과 보고서", "브랜드 담당자", "보기 · 협업 문의(미디어킷)", "마이크리에이터"],
  ["보호자 페이지", "보호자", "시간표·출결·수강료 보기, 결석·늦음 미리 알리기", "마이에듀"],
];
const CMP = [
  ["대표 서비스", "슬랙, 잔디", "플로우, 아사나", "노션", "—"],
  ["중심에 두는 것", "채널과 대화", "프로젝트와 업무", "페이지와 데이터베이스", "나의 하루와 돈이 걸린 결정"],
  ["바깥 사람", "게스트 계정으로 초대", "게스트로 프로젝트에 초대", "페이지 단위 게스트 초대, 공개 링크", "직원·파트너는 역할로 초대, 고객은 가입 없이 확인 링크"],
  ["견적·청구·입금", "보통 다른 도구와 함께", "보통 다른 도구와 함께", "표를 직접 만들어 관리", "기본 기능 — 견적·납품·청구·입금이 한 안건으로"],
  ["현장 근무자", "대화방에 함께 들어옴", "업무 담당자로 참여", "페이지를 공유", "휴대폰에 오늘 할 일만, 금액·예약자 정보는 전송하지 않음"],
  ["잘 맞는 곳", "하루 종일 대화가 오가는 팀", "여러 팀이 일을 나눠 맡는 조직", "문서와 지식을 쌓는 팀", "1인~소규모, 고객·외주·근무자와 주고받는 일이 많은 사업"],
];
const COLLAB_FAQ = FAQ.find(([g]) => g === "함께 일하기")[1];
const COLLAB_NAV = [["ways", "들어오는 길"], ["roles", "역할별 범위"], ["review", "맡기기와 검수"], ["links", "확인 링크"], ["notify", "의견과 알림"], ["ai", "AI"], ["manage", "기록과 정리"], ["compare", "다른 협업툴과"], ["faq", "자주 묻는 질문"]];
page({
  file: "collaboration.html", active: "collab",
  title: "협업 기능 — 외주 파트너·직원·근무자·고객과 함께 일하기 | 마이웍스",
  desc: "마이웍스 협업 기능. 외주 파트너·직원·현장 근무자는 역할에 맞게 초대하고, 고객·거래처는 가입 없이 확인 링크로 승인합니다. 역할마다 서버가 보내는 데이터가 달라 금액·연락처가 새지 않습니다.",
  crumbs: [["함께 일하기", "/collaboration"]],
  ldNodes: [faqLd(COLLAB_FAQ)],
  images: ["invite.jpg", "review-request.jpg", "board.jpg", "link-approve.jpg", "share-progress.jpg", "inbox.jpg"],
  og: { title: "필요한 사람만, 보여 줄 만큼만", kicker: "마이웍스 · 함께 일하기", sub: "초대 · 역할 · 검수 · 확인 링크 · 알림" },
  body: `
<section class="hero sub">
  <div class="wrap">
    <p class="kicker">마이웍스 · 함께 일하기</p>
    <h1>함께 일하기<span class="h-sub">필요한 사람만, 보여 줄 만큼만</span></h1>
    <p class="lead answer">${esc(COLLAB.a)}</p>
    <div class="guide-quick">${COLLAB_NAV.map(([id, n]) => `<a class="pill" href="#${id}">${n}</a>`).join("")}</div>
  </div>
</section>

<section class="sec" id="ways">
  <div class="wrap">
    <h2>들어오는 길은 두 가지입니다</h2>
    <p class="lead">매일 함께 일하는 사람은 계정으로, 한두 번 확인만 하면 되는 사람은 링크로 들어옵니다.</p>
    <div class="ways">
      <div>
        <b>계정으로 함께 일하는 사람</b>
        <p class="muted small">직원, 외주 파트너, 현장 근무자, 시설 담당</p>
        <ul class="checks">
          <li><b>사람 초대 링크</b> — 사람마다 다른 링크. 받은 사람이 아이디를 만들면 승인 없이 정한 프로젝트에 바로 참여합니다. 유효 기간은 7·14·30일</li>
          <li><b>팀 초대 코드</b> — 여러 사람에게 같은 주소를 보내고, 들어온 신청을 관리자가 역할을 골라 승인합니다</li>
          <li><b>아이디 직접 발급</b> — 아이디와 임시 비밀번호를 정해 바로 만들어 줍니다. 근무자라면 단가와 담당 지점도 함께</li>
        </ul>
      </div>
      <div>
        <b>계정 없이 답하는 사람</b>
        <p class="muted small">고객, 거래처, 공급처, 보호자, 브랜드 담당자</p>
        <ul class="checks">
          <li><b>확인 링크</b> — 견적서·납품물·청구서·발주서 한 건을 보고 승인·확인·수정 요청만 합니다</li>
          <li><b>진행 상황 공유</b> — 프로젝트 진행률과 업무 목록을 읽기 전용으로 봅니다</li>
          <li><b>확장판 링크</b> — 임금명세서, 협찬 조건 확인서·미디어킷, 보호자 페이지</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="sec alt" id="roles">
  <div class="wrap">
    <h2>역할별로 보이는 범위</h2>
    <p class="lead">역할마다 서버가 보내는 데이터가 다릅니다. 아래 ‘보내지 않는 것’은 화면에서 가리는 것이 아니라 그 사람 기기로 아예 전송되지 않습니다.</p>
    <div class="table-wrap stack-wrap"><table class="stack">
      <thead><tr><th>역할</th><th>이런 사람</th><th>들어오는 법</th><th>보는 것 · 하는 일</th><th>보내지 않는 것</th></tr></thead>
      <tbody>${ROLE_TABLE.map(([r, w, h, s, n]) => `<tr><td>${esc(r)}</td><td data-label="이런 사람">${esc(w)}</td><td data-label="들어오는 법">${esc(h)}</td><td data-label="보는 것 · 하는 일">${esc(s)}</td><td data-label="보내지 않는 것">${esc(n)}</td></tr>`).join("")}</tbody>
    </table></div>
    <div class="two role-more">
      <figure class="shot-frame">
        <img class="shot" src="/site/img/invite.jpg" alt="사람 초대 창 — 초대할 사람, 역할(협력사)과 그 역할이 볼 수 있는 범위 안내, 함께할 프로젝트, 보낼 메시지, 링크 유효 기간 (예시 데이터)"${imgDim("invite.jpg")} loading="lazy">
        <figcaption class="muted small">역할을 고르면 그 사람이 볼 수 있는 범위가 창 안에 안내됩니다.</figcaption>
      </figure>
      <div>
        <h3>누가 누구를 부를 수 있나</h3>
        <ul class="checks">
          <li>관리자는 모든 역할로, 직원은 자기가 담당·참여한 프로젝트에 협력사로만 초대합니다</li>
          <li>현장 근무자는 마이스토어나 마이셀러를, 시설 담당은 마이스토어를 켜면 고를 수 있습니다</li>
          <li>플랜(일·주·월 계획)은 역할과 관계없이 본인만 봅니다</li>
          <li>결제를 시작한 뒤 요금이 붙는 자리는 관리자·직원 좌석뿐입니다. 협력사·현장 근무자·시설 담당은 무료 게스트(등급마다 인원 한도)이고, 링크를 받는 사람은 계정이 필요 없습니다</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="sec" id="review">
  <div class="wrap two start">
    <div>
      <h2>맡기기와 검수</h2>
      <p class="lead">‘다 했어요?’를 묻지 않아도 됩니다. 맡은 사람이 결과물을 올리면 맡긴 쪽 화면에 결정할 일로 올라옵니다.</p>
      <ol class="steps">
        <li><div><b>맡기기</b><p>프로젝트나 매장에 업무를 만들고 담당자와 마감을 정합니다. 맡은 사람에게 알림이 갑니다.</p></div></li>
        <li><div><b>검수 요청</b><p>담당자가 업무에서 ‘검수 요청’을 누르고 납품물 링크(“제목 | 링크”)와 메모를 적습니다. 업무는 ‘검토’로 바뀝니다.</p></div></li>
        <li><div><b>승인 또는 보완</b><p>관리자나 그 프로젝트에서 일하는 직원이 ‘오늘 결정할 것’에서 승인하거나 사유를 적어 보완을 요청합니다. 본인이 맡은 업무는 본인이 승인할 수 없습니다.</p></div></li>
        <li><div><b>고객 확인이 필요하면</b><p>납품 확인 링크를 보내 고객이 직접 확인하게 합니다. 고객이 확인하면 업무가 완료되고, 수정을 요청하면 사유와 함께 담당자에게 돌아갑니다.</p></div></li>
      </ol>
    </div>
    <figure class="shot-frame phone-frame">
      <img class="shot phone-shot" src="/site/img/review-request.jpg" alt="협력사 휴대폰의 검수 요청 창 — 납품물 링크와 요청 메모를 적고 ‘검수 요청 보내기’ (예시 데이터)"${imgDim("review-request.jpg")} loading="lazy">
      <figcaption class="muted small">외주 파트너의 휴대폰. 결과물 링크와 메모를 붙여 검수를 요청합니다.</figcaption>
    </figure>
  </div>
  <div class="wrap">
    <figure class="shot-frame board-frame">
      <img class="shot" src="/site/img/board.jpg" alt="업무보드 — 대기·진행중·검토·완료 칸에 업무가 담당자와 마감일과 함께 놓여 있고, 검토 칸의 업무에 ‘검수 요청’ 표시가 붙어 있다 (예시 데이터)"${imgDim("board.jpg")} loading="lazy">
      <figcaption class="muted small">업무보드. 프로젝트와 매장의 업무를 대기 → 진행중 → 검토 → 완료로 한눈에 봅니다.</figcaption>
    </figure>
  </div>
</section>

<section class="sec alt" id="links">
  <div class="wrap">
    <h2>확인 링크 — 계정 없는 상대에게</h2>
    <p class="lead">받은 사람은 로그인 없이 내용을 보고 정해진 버튼만 누릅니다. 누른 결과는 보낸 사람의 활동 기록과 ‘오늘 결정할 것’에 바로 남고, 알림함으로도 알려 줍니다.</p>
    <div class="table-wrap stack-wrap"><table class="stack">
      <thead><tr><th>링크</th><th>받는 사람</th><th>할 수 있는 것</th><th>만드는 곳</th></tr></thead>
      <tbody>${LINK_TABLE.map(([l, w, a, f]) => `<tr><td>${esc(l)}</td><td data-label="받는 사람">${esc(w)}</td><td data-label="할 수 있는 것">${esc(a)}</td><td data-label="만드는 곳">${esc(f)}</td></tr>`).join("")}</tbody>
    </table></div>
    <div class="two links-more">
      <div>
        <h3>링크의 규칙</h3>
        <ul class="checks">
          <li>확인 링크는 30일(견적은 만들 때 정한 기간) 동안 열리고, 같은 대상으로 새 링크를 만들면 이전 링크는 닫힙니다</li>
          <li>링크 페이지에는 고객 연락처, 내부 메모, 다른 업무 정보가 나가지 않습니다</li>
          <li>수정 요청이 온 견적은 고친 뒤 같은 링크로 다시 승인받습니다</li>
          <li>진행 상황 공유는 몇 번 열어 봤는지 보이고, ‘공유 중지’를 누르면 바로 닫힙니다. 예산·메모·의견·담당자 이름은 나가지 않습니다</li>
          <li>링크를 만드는 창마다 ‘문자·알림톡’ 버튼이 있어 받는 사람과 문구가 채워진 채로 보냅니다</li>
        </ul>
      </div>
      <div class="phones two-phones">
        <figure><img class="shot phone-shot" src="/site/img/link-approve.jpg" alt="고객이 휴대폰으로 여는 견적 확인 링크 — 항목과 합계, ‘견적을 승인합니다’와 ‘수정을 요청합니다’ 버튼 (예시 데이터)"${imgDim("link-approve.jpg")} loading="lazy"><figcaption><span class="who-tag">고객</span><b>견적 확인 링크</b></figcaption></figure>
        <figure><img class="shot phone-shot" src="/site/img/share-progress.jpg" alt="로그인 없이 보는 진행 상황 공유 페이지 — 진행률과 진행 중·검토 중·할 일·완료 업무 (예시 데이터)"${imgDim("share-progress.jpg")} loading="lazy"><figcaption><span class="who-tag">고객</span><b>진행 상황 공유</b></figcaption></figure>
      </div>
    </div>
  </div>
</section>

<section class="sec" id="notify">
  <div class="wrap two">
    <div>
      <h2>의견과 알림</h2>
      <p class="lead">마이웍스에는 채팅방이 없습니다. 대신 일에 붙은 의견과, 내가 움직일 차례를 알려 주는 알림이 있습니다.</p>
      <ul class="checks">
        <li><b>의견</b> — 프로젝트와 매장마다 남기면 함께하는 사람에게 알림이 갑니다. 협력사도 씁니다</li>
        <li><b>알림함</b> — 견적 승인·수정 요청, 납품 확인, 청구서 문의, 업무 배정, 검수 요청, 참여 요청, 초대 수락이 사람마다 쌓입니다</li>
        <li><b>때 맞춘 알림</b> — 내 업무 마감 전날 오후 5시, 입금 기한·견적 유효기간 전날</li>
        <li><b>아침 요약</b> — 하루 한 번(기본 8시 30분) 오늘 마감·지연·챙길 것. 없는 날은 보내지 않습니다</li>
        <li><b>알림 설정</b> — 받을 종류와 방해 금지 시간(기본 밤 10시~아침 8시)을 사람마다 정합니다</li>
        <li><b>휴대폰 푸시</b> — ${PRIVACY_NEXT.from}부터 기기마다 켭니다. 아이폰은 홈 화면에 추가한 마이웍스에서 켭니다</li>
        <li><b>문자·알림톡</b> — 내 솔라피 계정을 연결하면 고객 휴대폰으로 바로 보냅니다. 요금은 솔라피에 직접 내고, 마이웍스가 따로 받는 돈은 없습니다</li>
      </ul>
    </div>
    <figure class="shot-frame">
      <img class="shot" src="/site/img/inbox.jpg" alt="알림함 — 클로드 제안, 견적 수정 요청, 견적 승인, 직원과 외주 파트너가 남긴 의견이 차례로 쌓여 있다 (예시 데이터)"${imgDim("inbox.jpg")} loading="lazy">
      <figcaption class="muted small">알림함. 누르면 그 화면으로 가고 읽음으로 바뀝니다.</figcaption>
    </figure>
  </div>
</section>

<section class="sec alt" id="ai">
  <div class="wrap two start">
    <div>
      <h2>AI도 같은 규칙을 따릅니다</h2>
      <p class="lead">클로드 같은 AI를 MCP로 연결하면 내 데이터로 답하고, 바꾸는 일은 사람에게 제안으로 올립니다.</p>
      <a class="text-link" href="/guide#ai-접속--클로드를-마이웍스에-연결하기">AI 접속 설정 방법 →</a>
    </div>
    <ul class="checks">
      <li>토큰은 만든 사람의 역할·권한 범위 안에서만 읽습니다</li>
      <li>협력사와 현장 근무자는 토큰을 만들 수 없습니다</li>
      <li>쓰기 토큰도 데이터를 바로 고치지 않고 제안을 올립니다. ‘오늘 결정할 것’에서 승인해야 반영되고, 자동 반영은 관리자가 고른 종류만 됩니다</li>
      <li>AI가 만든 업무·연락처에는 AI 표시가 붙습니다</li>
      <li>역할이 바뀌거나 비활성화·삭제되면 그 사람의 토큰도 함께 회수됩니다</li>
    </ul>
  </div>
</section>

<section class="sec" id="manage">
  <div class="wrap">
    <h2>기록과 정리</h2>
    <p class="lead">함께 일한 흔적은 남기고, 끝난 관계는 깔끔하게 닫습니다.</p>
    ${trustHtml()}
    <ul class="checks two-col-list">
      <li><b>보낸 초대</b> — 보냄 · 열어 봄 · 참여함 · 기한 지남 · 취소함이 보이고, 다시 보내거나 취소합니다</li>
      <li><b>팀 초대 코드</b> — 주소가 밖으로 퍼졌다면 ‘코드 다시 만들기’로 이전 주소를 막습니다</li>
      <li><b>삭제</b> — 계정이 지워지고 맡았던 업무는 미배정으로 바뀝니다</li>
      <li><b>비밀번호</b> — 서버에는 복원할 수 없는 해시로만 저장하고, 비밀번호를 바꾸면 다른 기기는 다시 로그인해야 합니다</li>
    </ul>
  </div>
</section>

<section class="sec alt" id="compare">
  <div class="wrap">
    <h2>다른 협업툴과 함께 쓰기</h2>
    <p class="lead">메신저형·프로젝트 관리형·문서형 협업툴은 저마다 잘하는 일이 있습니다. 마이웍스는 그 자리를 대신하기보다, 바깥 사람과 주고받는 결정과 돈이 걸린 일을 맡습니다.</p>
    <div class="table-wrap stack-wrap cmp-wrap"><table class="stack cmp">
      <thead><tr><th>구분</th><th>메신저형</th><th>프로젝트 관리형</th><th>문서형</th><th>마이웍스</th></tr></thead>
      <tbody>${CMP.map(([k, a, b, c, d]) => `<tr><td>${esc(k)}</td><td data-label="메신저형">${esc(a)}</td><td data-label="프로젝트 관리형">${esc(b)}</td><td data-label="문서형">${esc(c)}</td><td data-label="마이웍스" class="me">${esc(d)}</td></tr>`).join("")}</tbody>
    </table></div>
    <p class="muted small">각 협업툴의 기능과 요금은 바뀔 수 있습니다. 2026년 12월 각 서비스의 공개 안내를 바탕으로 유형별로 정리했습니다. 게스트 규칙 비교는 <a class="inline-link" href="/blog/collaboration-guest-access">협업툴 게스트 권한 비교</a> 글에 있습니다.</p>
    <h3>함께 쓰는 법</h3>
    <ul class="checks">
      <li><b>대화는 메신저에서, 결정은 마이웍스에</b> — 견적 승인, 검수, 입금처럼 나중에 다시 찾을 일은 마이웍스에 남깁니다</li>
      <li><b>링크는 어디로든</b> — 확인 링크와 초대 링크는 카카오톡·문자·메일·메신저 어디에 붙여 넣어도 열립니다</li>
      <li><b>문서는 있던 곳에</b> — 노션이나 구글 드라이브 문서는 프로젝트의 링크나 업무의 납품물 칸에 주소로 붙입니다</li>
    </ul>
  </div>
</section>

<section class="sec" id="faq">
  <div class="wrap two start">
    <div>
      <p class="kicker">자주 묻는 질문</p>
      <h2>함께 일하기에 대해 많이 묻는 것</h2>
      <p>답이 없으면 앱의 ‘문의’나 <a class="inline-link" href="mailto:${BIZ.email}">${BIZ.email}</a>로 물어 주세요.</p>
      <a class="text-link" href="/guide#사람--구성원과-연락처">가이드: 사람 — 구성원과 연락처 →</a>
    </div>
    ${faqHtml(COLLAB_FAQ)}
  </div>
</section>
<section class="sec alt">
  <div class="wrap">
    <h2>함께 읽으면 좋은 글</h2>
    <div class="post-grid">${["collaboration-guest-access", "assign-work-without-kakao", "staff-customer-data-privacy", "freelancer-quote-approval", "receivables-management", "work-management-tool-checklist"].map((sl) => postCard(ARTICLES.find((a) => a.slug === sl))).join("")}</div>
    <a class="text-link" href="/blog/">블로그 전체 보기 →</a>
  </div>
</section>
<section class="sec cta-sec">
  <div class="wrap center">
    <h2>함께 일할 사람 한 명부터 불러 보세요</h2>
    <p class="lead">가입하고 프로젝트 하나를 만든 뒤 초대 링크를 보내면 됩니다. 지금은 기본 기능과 확장판이 모두 무료입니다.</p>
    <div class="cta center"><a class="btn primary" href="/start">무료로 시작하기</a><a class="btn" href="/features">기본 기능 보기</a></div>
  </div>
</section>`,
});

const FEATS = [
  { id: "today", name: "오늘", head: "아침에 열면 결정할 것부터 보입니다",
    lead: "마이웍스의 첫 화면은 할 일 목록이 아니라 ‘오늘 결정할 것’입니다. 내가 손대지 않으면 멈춰 있는 일을 먼저 처리하게 합니다.",
    items: ["오늘 브리핑 — 지연, 오늘 마감, 검토 대기, 결정할 것의 개수", "검수 요청 — 담당자가 결과물을 올리고 확인을 요청한 업무를 승인하거나 보완 요청", "견적 수정 요청 — 고객이 확인 링크에서 수정을 요청한 견적", "입금 기한이 지난 청구서 — 입금 확인 또는 청구 링크 다시 보내기", "AI 제안 — 클로드가 올린 업무 추가·상태 변경·연락처 제안을 승인하거나 거절", "합류 요청 — 초대 링크로 들어온 팀원 승인"] },
  { id: "work", name: "일", head: "맡기고, 검수 요청을 받고, 승인으로 끝냅니다",
    lead: "프로젝트와 매장의 업무를 한 보드에서 대기 → 진행중 → 검토 → 완료로 관리합니다. ‘다 했어요?’를 묻지 않아도 됩니다.",
    items: ["프로젝트 — 브랜드별 카드, 업무 목록, 목표, 메모, 링크, 의견, 예산", "매장 — 지점별 업무, 정기 점검, 매출·비용, 메모", "업무보드 — 프로젝트·매장 업무를 한 보드에서, 검수와 AI 표시 포함", "검수 흐름 — 담당자가 납품물 링크와 메모를 붙여 요청, 본인 업무는 본인이 승인할 수 없음", "의견 — 프로젝트·매장마다 남기면 함께하는 사람에게 알림, 협력사도 작성", "반복 업무와 템플릿 — 매주·매월 자동 생성, 자주 쓰는 업무 묶음 저장", "플랜 — 일·주·월 계획과 체크리스트를 나만 보는 공간에서"] },
  { id: "deal", name: "거래", head: "견적에서 입금까지 한 줄로 잇습니다",
    lead: "고객 → 견적 → 진행·납품 → 청구 → 입금 확인이 한 안건으로 이어집니다. 어느 단계에서 멈춘 거래인지 바로 보입니다.",
    items: ["연락처 — 고객·거래처·외주를 이름·회사·구분·메모로 관리하고 검색", "견적 — 항목·수량·단가를 넣으면 공급가·부가세·합계 계산, 단가표에서 골라 넣기", "견적 승인 — 고객이 확인 링크에서 승인하면 안건이 ‘진행’으로, 승인된 견적은 수정 불가 (프로)", "납품 확인 — 결과물 확인 링크를 보내고 확인 또는 수정 요청을 받음 (베이직 포함)", "청구 — 부가세 10% 별도 / 3.3% 원천징수 / 없음 중 선택해 받을 금액 계산 (프로)", "입금 확인과 미수금 — 입금되면 안건이 완료되고 재무에 수입으로 기록"] },
  { id: "money", name: "돈", head: "매출과 비용이 한곳으로 모입니다",
    lead: "직접 적은 수입·지출과 거래 입금, 매장·판매의 매출과 비용이 돈 메뉴로 모입니다. 월말에 통장을 다시 계산하지 않아도 됩니다.",
    items: ["돈 기록 — 금액·구분·항목·메모를 한 줄로 적으면 바로 기록, 빠른 입력에서 “점심 12,000원”처럼 적어도 됨", "이달 손익 — 홈과 돈 메뉴에서 이번 달 수입·지출·남는 돈과 최근 12개월 흐름", "모이는 기록 — 거래 입금, 마이스토어·마이셀러에서 보낸 기록이 들어오고 항목별·출처별로 나눠 봄", "CSV 내보내기 — 세무사에게 보낼 자료를 엑셀로 열 수 있는 형식으로"] },
  { id: "people", name: "사람", head: "연락처를 가져오고, 사람마다 초대 링크로 부릅니다",
    lead: "구글·휴대폰에 있는 연락처를 한 번에 옮기고, 함께 일할 사람에게는 초대 링크를 보냅니다. 보이는 범위는 화면에서 숨기지 않고 서버가 애초에 보내지 않는 방식으로 지킵니다.",
    items: ["연락처 가져오기 — 구글 연락처(CSV), 아이폰·안드로이드(vCard), 네이버·아웃룩·엑셀(CSV), 붙여넣기. 같은 이메일·휴대폰은 하나로 합침", "사람 초대 — 사람마다 다른 링크를 카카오톡·문자·메일로 보내고, 받은 사람이 아이디를 만들면 승인 없이 지정한 프로젝트에 바로 참여", "보낸 초대 — 열어 봤는지, 참여했는지 보이고 취소하거나 기한을 다시 열 수 있음", "팀 초대 코드 — 여러 사람에게 같은 주소를 보내고 관리자가 승인하는 방식도 그대로", "역할 5가지 — 관리자, 직원, 현장 근무자, 시설 담당, 협력사", "현장 근무자 — 오늘 청소·시설 신고·오늘 발송만 보이고 예약자 이름·연락처·금액은 전송되지 않음", "협력사 — 참여 프로젝트와 맡은 업무만 보이고 예산·매출·연락처는 전송되지 않음", "퇴사·계약 종료 — 비활성화하면 즉시 로그아웃, 만든 AI 토큰도 함께 회수"] },
  { id: "link", name: "확인 링크", head: "고객은 가입 없이 링크 하나로 승인합니다",
    lead: "견적서, 납품물, 청구서를 링크로 보냅니다. 받은 사람은 로그인 없이 내용을 보고 승인·확인·수정 요청만 할 수 있습니다.",
    items: ["진행 상황 공유 — 프로젝트 진행률과 업무 목록을 읽기 전용 링크로 보여 주고, 몇 번 열어 봤는지 확인. 예산·메모·의견은 나가지 않음", "상대가 누른 결과는 내 ‘오늘 결정할 것’과 활동 기록에 바로 남음", "링크는 30일(견적은 정한 기간) 동안 유효하고, 새 링크를 만들면 이전 링크는 닫힘", "링크 페이지에는 고객 연락처, 내부 메모, 다른 업무 정보가 나가지 않음", "수정 요청이 오면 고친 뒤 같은 링크로 다시 승인받을 수 있음"] },
  { id: "notify", name: "알림·연결", head: "알아야 할 일은 먼저 알려 주고, 고객에게는 바로 보냅니다",
    lead: "확인하러 들어가지 않아도 됩니다. 내가 움직여야 할 일이 생기면 알림함에 쌓이고, 견적서와 청구서는 만든 자리에서 고객 휴대폰으로 보냅니다.",
    items: ["알림함 — 견적 승인·수정 요청, 납품 확인, 업무 배정, 검수 요청, 참여 요청이 사람마다 쌓임", "때 맞춘 알림 — 업무 마감 전날, 입금 기한·견적 유효기간 전날, 세금 일정 3일 전과 당일", "아침 요약 — 오늘 마감·지연·챙길 것을 하루 한 번. 없는 날은 보내지 않음", "알림 설정 — 받을 종류, 방해 금지 시간, 아침 요약 시각을 사람마다", "문자·알림톡 — 링크를 만든 창에서 바로 발송. 내 솔라피 계정을 연결해 쓰고 요금은 솔라피에 직접", "자동 안내 — 입금 기한 전·지남, 견적 회신 요청, 예약 전날 안내. 낮 시간에만 보내고 직전에 상태를 다시 확인", "빠른 입력·찾기 — 한 줄로 업무·지출·연락처를 넣고 이름으로 화면을 찾음 (Ctrl+K, 휴대폰은 ＋)", `휴대폰 푸시 — ${PRIVACY_NEXT.from}부터 기기마다 켬. 휴대폰은 홈 화면에 추가하면 앱처럼 열림`] },
  { id: "ai", name: "AI 접속", head: "클로드가 내 데이터로 답하고, 변경은 제안으로 올립니다",
    lead: "개인 토큰으로 클로드를 커넥터(MCP)로 연결하면 “오늘 뭐 해야 해?”, “외주 미수금 얼마야?”에 내 워크스페이스 데이터로 답합니다.",
    items: ["읽기 토큰 — 묻고 정리하는 용도 (베이직 1개)", "쓰기 토큰 — 업무 추가·상태 변경·메모·연락처·외주 안건을 ‘제안’으로 올림 (프로)", "제안 → 승인 — 홈에서 승인해야 반영, 자동 반영은 고른 종류만", "AI가 만든 업무·연락처에는 AI 표시", "토큰은 만든 사람의 권한 범위 안에서만 읽고, 시간당 60회·하루 1,500회까지"] },
  { id: "data", name: "데이터·보안", head: "데이터는 이용자의 것입니다",
    lead: "워크스페이스끼리는 데이터가 완전히 분리됩니다. 운영자 화면에도 업무 내용은 보이지 않고 개수만 보입니다.",
    items: ["전체 백업·복원 — 백업 파일 하나로 내려받고 다른 기기에서 복원", "비밀번호·AI 토큰은 복원할 수 없는 해시(PBKDF2)로만 저장", "비밀번호 10회 연속 오류 시 10분 잠금, 30일 미사용 로그인 자동 종료", "모든 통신은 HTTPS, 데이터는 Cloudflare 클라우드에 보관", "이용자 데이터를 AI 학습에 쓰지 않음"] },
];
page({
  file: "features.html", active: "features",
  title: "기본 기능 — 1인 사업자·소규모 팀 업무관리 | 마이웍스",
  og: { title: "매일 여는 다섯 메뉴", kicker: "마이웍스 기본 기능", sub: "오늘 결정할 것 · 일 · 거래 · 돈 · 사람" },
  desc: "마이웍스 기본 기능 소개. 오늘 결정할 것, 프로젝트·업무보드, 견적·납품·청구, 재무, 구성원·연락처, 확인 링크, AI 접속까지 1인 사업자와 소규모 팀이 매일 쓰는 업무관리 기능입니다.",
  crumbs: [["기본 기능", "/features"]],
  ldNodes: [APP_LD],
  body: `
<section class="hero sub">
  <div class="wrap">
    <p class="kicker">마이웍스 기본 기능</p>
    <h1>매일 여는 업무관리<span class="h-sub">오늘 · 일 · 거래 · 돈 · 사람을 한곳에</span></h1>
    <p class="lead">어떤 일을 하든 똑같이 쓰는 기본 기능입니다. 베이직(무료)에서 대부분 쓸 수 있고, 견적 승인·청구·AI 쓰기처럼 표시한 기능은 프로에서 열립니다.</p>
    <div class="guide-quick">${FEATS.map((f) => `<a class="pill" href="#${f.id}">${f.name}</a>`).join("")}</div>
  </div>
</section>
${FEATS.map((f, i) => `
<section class="sec${i % 2 ? " alt" : ""}" id="${f.id}">
  <div class="wrap feat-row">
    <div>
      <p class="kicker">${f.name}</p>
      <h2>${f.head}</h2>
      <p class="lead">${f.lead}</p>
      ${f.id === "people" || f.id === "link" || f.id === "work" ? `<a class="text-link" href="/collaboration${f.id === "work" ? "#review" : f.id === "link" ? "#links" : "#roles"}">함께 일하는 방식 자세히 →</a>` : ""}
    </div>
    <ul class="checks">${f.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
  </div>
</section>`).join("")}
<section class="sec">
  <div class="wrap">
    <h2>엑셀·카톡으로 할 때와 무엇이 달라지나</h2>
    <div class="table-wrap stack-wrap"><table class="stack">
      <thead><tr><th>상황</th><th>엑셀·카톡·메모장</th><th>마이웍스</th></tr></thead>
      <tbody>
        <tr><td>견적 승인</td><td data-label="엑셀·카톡·메모장">카톡으로 “네, 진행해 주세요”. 어느 버전에 대한 답인지 남지 않는다</td><td data-label="마이웍스">확인 링크에서 승인. 승인한 견적과 시각이 기록되고 안건이 진행으로 바뀐다</td></tr>
        <tr><td>일 맡기기</td><td data-label="엑셀·카톡·메모장">단톡방에 지시하고 “다 했어요?”를 다시 묻는다</td><td data-label="마이웍스">담당자가 검수를 요청하면 홈에 올라오고, 승인하거나 보완을 요청한다</td></tr>
        <tr><td>근무자와 공유</td><td data-label="엑셀·카톡·메모장">예약 목록을 통째로 보낸다. 연락처와 금액도 함께 간다</td><td data-label="마이웍스">근무자 기기에는 오늘 할 일만 간다. 예약자 정보와 금액은 전송되지 않는다</td></tr>
        <tr><td>미수금 확인</td><td data-label="엑셀·카톡·메모장">월말에 통장과 청구 메일을 맞춰 본다</td><td data-label="마이웍스">입금 기한이 지난 청구서가 홈에 올라온다</td></tr>
        <tr><td>월 손익</td><td data-label="엑셀·카톡·메모장">시트를 여러 개 열어 다시 더한다</td><td data-label="마이웍스">매장·외주·판매 매출과 비용이 돈 메뉴로 모인다</td></tr>
      </tbody>
    </table></div>
  </div>
</section>
<section class="sec alt">
  <div class="wrap">
    <p class="kicker">확장판</p>
    <h2>하는 일에 맞춰 필요한 것만 켭니다</h2>
    <p class="lead">기본 기능 위에 확장판을 스위치처럼 켭니다. 끄면 메뉴만 사라지고 데이터는 남습니다.</p>
    <div class="svc-grid">${SVC.map((s) => svcCard(s)).join("")}</div>
  </div>
</section>
${relatedPosts("features", "업무관리에 관한 글", 6)}
<section class="sec cta-sec">
  <div class="wrap center">
    <h2>기본 기능은 계속 무료입니다</h2>
    <p class="lead">카드 등록 없이 시작하고, 쓰다가 필요해지면 확장판을 켭니다. 지금은 모두 무료입니다.</p>
    <div class="cta center"><a class="btn primary" href="/start">무료로 시작하기</a><a class="btn" href="/pricing">가격 보기</a></div>
  </div>
</section>`,
});

// ---------- 자주 묻는 질문 ----------
const FAQ_ALL = FAQ.flatMap(([, items]) => items);
page({
  file: "faq.html", active: "faq",
  title: "자주 묻는 질문 — 마이웍스 요금·가입·데이터·AI 연결",
  desc: "마이웍스 자주 묻는 질문. 어떤 서비스인지, 무료로 쓸 수 있는지, 가입과 초대, 요금과 환불, 데이터 저장과 보안, 클로드 AI 연결까지 한곳에 모았습니다.",
  og: { title: "궁금한 점을 모았습니다", kicker: "마이웍스 자주 묻는 질문" },
  crumbs: [["자주 묻는 질문", "/faq"]],
  ldNodes: [faqLd(FAQ_ALL)],
  body: `
<section class="hero sub">
  <div class="wrap">
    <p class="kicker">자주 묻는 질문</p>
    <h1>궁금한 점을 모았습니다</h1>
    <p class="lead">찾는 답이 없으면 앱의 ‘문의’나 <a class="inline-link" href="mailto:${BIZ.email}">${BIZ.email}</a>로 알려 주세요. 영업일 기준 2일 안에 답합니다.</p>
    <div class="guide-quick">${FAQ.map(([g], i) => `<a class="pill" href="#faq-${i + 1}">${esc(g)}</a>`).join("")}</div>
  </div>
</section>
<section class="sec">
  <div class="wrap faq-page">
    ${FAQ.map(([g, items], i) => `<div class="faq-group" id="faq-${i + 1}"><h2>${esc(g)}</h2>${faqHtml(items)}</div>`).join("")}
    <p class="muted small">요금은 예정 요금이며 정식 요금은 공개 베타 때 확정합니다. 자세한 기준은 <a class="inline-link" href="/pricing">가격</a>, <a class="inline-link" href="/terms">이용약관</a>, <a class="inline-link" href="/privacy">개인정보처리방침</a>에 있습니다.</p>
  </div>
</section>
<section class="sec cta-sec">
  <div class="wrap center">
    <h2>직접 써 보는 것이 가장 빠릅니다</h2>
    <div class="cta center"><a class="btn primary" href="/start">무료로 시작하기</a><a class="btn" href="/guide">가이드 보기</a></div>
  </div>
</section>`,
});

// ---------- 회사 소개 ----------
page({
  file: "about.html", active: "about",
  title: "회사 소개 — 마이웍스를 만드는 ㈜블랭크",
  og: { title: "직접 쓰려고 만든 업무 도구입니다", kicker: "회사 소개 · ㈜블랭크", sub: "10년 넘게 340개가 넘는 공간을 기획·운영해 온 회사" },
  desc: "마이웍스는 10년 넘게 340개가 넘는 공간을 기획·운영해 온 ㈜블랭크가 직접 쓰려고 만든 업무관리 서비스입니다. 만든 이유와 지키는 원칙, 회사 정보를 소개합니다.",
  crumbs: [["회사 소개", "/about"]],
  ldNodes: [ORG_LD],
  body: `
<section class="hero sub">
  <div class="wrap">
    <p class="kicker">회사 소개</p>
    <h1>직접 쓰려고 만든 업무 도구입니다</h1>
    <p class="lead">마이웍스는 ㈜블랭크가 만들고 매일 씁니다. 공간을 기획하고 운영하면서 필요했던 것을 하나씩 만들었고, 같은 방식으로 일하는 분들이 쓸 수 있게 열었습니다.</p>
  </div>
</section>
<section class="sec">
  <div class="wrap two start">
    <div>
      <h2>왜 만들었나</h2>
      <p>㈜블랭크와 대표 최시준은 10년 넘게 340개가 넘는 공간을 기획하고 운영해 왔습니다. 무인 파티룸 브랜드 쏘플파티룸을 만들었고, 공간 브랜딩·인테리어 서비스 Core Mood와 건물 운영 사업을 이어 오고 있습니다.</p>
      <p>공간이 늘수록 카톡방과 엑셀 시트도 함께 늘었습니다. 예약은 예약 사이트에, 청소 확인은 단톡방에, 견적은 메일에, 정산은 엑셀에 있었습니다. 사람을 더 뽑는 대신 일하는 방식을 바꾸기로 했고, 그 결과가 마이웍스입니다.</p>
      <p>그래서 마이웍스에는 실제로 매일 쓰는 기능부터 들어갑니다. 예약이 들어오면 청소 일정이 생기고, 근무자는 폰으로 체크리스트를 내고, 고객은 링크에서 견적을 승인합니다.</p>
    </div>
    <div>
      <h2>지키는 원칙</h2>
      <ul class="checks">
        <li><b>데이터는 이용자의 것입니다.</b> 언제든 전체를 내려받을 수 있고, 운영자도 업무 내용을 볼 수 없습니다.</li>
        <li><b>필요한 만큼만 보여 줍니다.</b> 근무자와 협력사 기기에는 일하는 데 필요한 정보만 전송합니다.</li>
        <li><b>거래에 수수료를 붙이지 않습니다.</b> 월 이용료만 받습니다.</li>
        <li><b>AI는 제안하고 사람이 승인합니다.</b> AI가 만든 것에는 표시를 붙입니다.</li>
        <li><b>세무·법률 판단은 하지 않습니다.</b> 자료 정리와 일정까지 돕고, 판단은 전문가에게 맡깁니다.</li>
      </ul>
    </div>
  </div>
</section>
<section class="sec alt">
  <div class="wrap">
    <h2>지금까지</h2>
    <div class="timeline">
      <div><time>2026. 10.</time><p>마이웍스 v4 — 등급, 오늘 결정할 것, 검수, 확인 링크, AI 접속, 아웃소싱·커머스</p></div>
      <div><time>2026. 10.</time><p>공개 홈페이지를 열고 마이스토어·마이빌딩·마이택스·마이셀러 계획 공개</p></div>
      <div><time>2026. 11.</time><p>정식 주소 myworks.ai.kr, 이용약관·개인정보처리방침 확정, 베타 운영 시작</p></div>
      <div><time>2026. 11.</time><p>연락처 가져오기, 사람마다 초대 링크, 진행 상황 공유, 소개 링크</p></div>
      <div><time>2026. 11.</time><p>무료 공개 시작, 마이스토어 네 업종·일 마감·점검, 마이셀러 송장 일괄 처리·발주·반품·정산 대사</p></div>
      <div><time>2026. 11.</time><p>마이택스(손익 구조·흐름·KPI·신고 자료·홈택스 자료 대조·세금 달력)와 마이피플(파트너·근무표·출퇴근·급여·임금명세서) 공개</p></div>
      <div><time>2026. 11.</time><p>마이마케팅(채널·캠페인 성과, 최적화·부스터, 콘텐츠 달력, 키워드, 기획 마법사) 공개</p></div>
      <div><time>2026. 11.</time><p>마이크리에이터(협찬 건 보드, 조건 확인서·결과 보고서, 미디어킷, 콘텐츠 제작, 수익, 단가·견적) 공개</p></div>
      <div><time>2026. 11.</time><p>마이에듀(오늘 수업·출석 체크, 수강료·회차권, 보호자 페이지, 반환 계산, 학습 리포트, 운영 점검) 공개</p></div>
      <div><time>2027. 1분기 예정</time><p>마이빌딩 출시</p></div>
    </div>
    <a class="text-link" href="/notice">바뀐 점 전체 보기 →</a>
  </div>
</section>
<section class="sec">
  <div class="wrap">
    <h2>회사 정보</h2>
    <div class="table-wrap stack-wrap"><table class="stack two-col">
      <tbody>
        <tr><td>상호</td><td>${BIZ.name}</td></tr>
        <tr><td>대표</td><td>${BIZ.ceo}</td></tr>
        <tr><td>사업자등록번호</td><td>${BIZ.no}</td></tr>
        <tr><td>주소</td><td>${BIZ.addr}</td></tr>
        <tr><td>문의</td><td><a class="inline-link" href="mailto:${BIZ.email}">${BIZ.email}</a> · ${BIZ.tel}</td></tr>
        <tr><td>제휴·베타 참여</td><td>세무사·관리업체·중개사 등 전문가 파트너와 베타 참여 문의를 메일로 받습니다.</td></tr>
      </tbody>
    </table></div>
  </div>
</section>
<section class="sec cta-sec">
  <div class="wrap center">
    <h2>같은 방식으로 일해 보고 싶다면</h2>
    <div class="cta center"><a class="btn primary" href="/start">무료로 시작하기</a><a class="btn" href="/features">기본 기능 보기</a></div>
  </div>
</section>`,
});

// ---------- 블로그 ----------
const catOrder = Object.keys(CATS).filter((k) => ARTICLES.some((a) => a.cat === k));
page({
  file: "blog/index.html", active: "blog",
  title: "블로그 — 혼자 일하는 사람을 위한 업무 노트 | 마이웍스",
  desc: "1인 사업자·프리랜서·소상공인을 위한 실무 글. 견적서·미수금, 종합소득세·부가세, 주휴수당·임금명세서, 학원 환불, 협찬 단가, 광고 성과, 파티룸·무인매장 운영을 정리합니다.",
  crumbs: [["블로그", "/blog/"]],
  og: { title: "혼자 일하는 사람을 위한 업무 노트", kicker: "마이웍스 블로그" },
  ldNodes: [{ "@type": "Blog", "@id": SITE + "/blog/#blog", name: "마이웍스 블로그", url: SITE + "/blog/", inLanguage: "ko-KR", publisher: { "@id": ORG_ID },
    blogPost: ARTICLES.map((a) => ({ "@type": "BlogPosting", headline: a.title, url: `${SITE}/blog/${a.slug}`, datePublished: a.date })) }],
  body: `
<section class="hero sub">
  <div class="wrap">
    <p class="kicker">블로그</p>
    <h1>혼자 일하는 사람을 위한 업무 노트</h1>
    <p class="lead">매장과 공간 운영, 외주 거래, 세금과 돈, 임대, 온라인 판매처럼 혼자 챙겨야 하는 일을 실무 순서대로 정리합니다.</p>
    <div class="guide-quick" role="group" aria-label="주제 고르기">
      <button type="button" class="pill on" data-filter="all">전체 ${ARTICLES.length}</button>
      ${catOrder.map((k) => `<button type="button" class="pill" data-filter="${k}">${esc(CATS[k])} ${ARTICLES.filter((a) => a.cat === k).length}</button>`).join("")}
    </div>
  </div>
</section>
<section class="sec tight">
  <div class="wrap">
    <div class="post-grid" id="post-list">${ARTICLES.map(postCard).join("")}</div>
    <p class="muted small" style="margin-top:22px">새 글은 <a class="inline-link" href="/rss.xml">RSS</a>로 받아 볼 수 있습니다.</p>
  </div>
</section>`,
});

const SVC_LINK = { features: ["마이웍스 기본 기능", "/features"], store: ["마이스토어", "/store"], building: ["마이빌딩", "/building"], tax: ["마이택스", "/tax"], seller: ["마이셀러", "/seller"], marketing: ["마이마케팅", "/marketing"], creator: ["마이크리에이터", "/creator"], edu: ["마이에듀", "/edu"], people: ["마이피플", "/people"] };
ARTICLES.forEach((a) => {
  // 소제목에 번호 앵커를 붙이고 목차를 만든다
  const toc = [];
  let body = a.body.replace(/<h2>([\s\S]*?)<\/h2>/g, (m, t) => { toc.push(t); return `<h2 id="s${toc.length}">${t}</h2>`; });
  if (a.qa && a.qa.length) { toc.push("자주 묻는 질문"); body += `\n<h2 id="s${toc.length}" class="qa-h">자주 묻는 질문</h2>\n<div class="post-qa">${a.qa.map(([q, ans]) => `<h3>${esc(q)}</h3><p>${esc(ans)}</p>`).join("")}</div>`; }
  const others = [...ARTICLES.filter((x) => x.slug !== a.slug && x.cat === a.cat), ...ARTICLES.filter((x) => x.slug !== a.slug && x.cat !== a.cat && x.svc.some((v) => a.svc.includes(v)))].slice(0, 3);
  const rest = others.length < 3 ? ARTICLES.filter((x) => x.slug !== a.slug && !others.includes(x)).slice(0, 3 - others.length) : [];
  const url = `/blog/${a.slug}`, postImg = SITE + (ogImage(url) || "/site/img/og.png");
  page({
    file: `blog/${a.slug}.html`, active: "blog", type: "article", lastmod: a.updated || a.date,
    title: `${a.title} | 마이웍스 블로그`, ogTitle: a.title, desc: a.desc,
    crumbs: [["블로그", "/blog/"], [a.title, url]],
    extra: `<meta property="article:published_time" content="${a.date}T09:00:00+09:00">\n<meta property="article:modified_time" content="${a.updated || a.date}T09:00:00+09:00">\n<meta property="article:section" content="${esc(CATS[a.cat])}">\n${a.tags.map((t) => `<meta property="article:tag" content="${esc(t)}">`).join("\n")}`,
    og: { title: a.title, kicker: `마이웍스 블로그 · ${CATS[a.cat]}`, color: (a.svc[0] && byId[a.svc[0]] && byId[a.svc[0]].color) || "#FF4712" },
    ldNodes: [{ "@type": "BlogPosting", "@id": SITE + url + "#post", headline: a.title, description: a.desc, url: SITE + url, mainEntityOfPage: SITE + url,
      datePublished: `${a.date}T09:00:00+09:00`, dateModified: `${a.updated || a.date}T09:00:00+09:00`, inLanguage: "ko-KR", articleSection: CATS[a.cat], keywords: a.tags.join(", "),
      wordCount: plain(a.body).split(" ").length, isPartOf: { "@id": SITE + "/blog/#blog" },
      ...(a.sum ? { abstract: a.sum.join(" ") } : {}),
      about: a.svc.filter((v) => v !== "features").map((v) => ({ "@id": `${SITE}/${v}#app` })),
      image: postImg, author: { "@type": "Organization", name: "마이웍스 팀", url: SITE + "/about" }, publisher: { "@id": ORG_ID } }, ORG_LD,
      ...(a.qa && a.qa.length ? [faqLd(a.qa)] : [])],
    body: `
<article class="post">
  <header class="post-head">
    <div class="wrap narrow">
      ${crumbNav([["블로그", "/blog/"], [CATS[a.cat], "/blog/"]])}
      <h1>${esc(a.title)}</h1>
      <p class="post-meta"><time datetime="${a.date}">${fmtDate(a.date)}</time> · 읽는 시간 ${readMin(a.body)}분 · <a href="/about">마이웍스 팀</a></p>
      <p class="lead">${esc(a.desc)}</p>
    </div>
  </header>
  <div class="wrap narrow">
    ${a.sum ? `<div class="sum"><b>핵심 요약</b><ul>${a.sum.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    ${toc.length > 2 ? `<nav class="post-toc" aria-label="이 글의 순서"><b>이 글의 순서</b><ul>${toc.map((t, i) => `<li><a href="#s${i + 1}">${t.replace(/<[^>]+>/g, "")}</a></li>`).join("")}</ul></nav>` : ""}
    <div class="doc post-body">${body}
      ${a.refs && a.refs.length ? `<div class="refs"><b>참고</b><ul>${a.refs.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(t)}</a></li>`).join("")}</ul></div>` : ""}
    </div>
    <div class="post-tags">${a.tags.map((t) => `<span>#${esc(t.replace(/\s+/g, ""))}</span>`).join("")}</div>
    <div class="byline"><b>글 · 마이웍스 팀</b><p>마이웍스를 만드는 ㈜블랭크가 씁니다. 10년 넘게 340개가 넘는 공간을 기획·운영하며 겪은 일과, 마이웍스를 쓰는 사장님들이 묻는 것을 정리합니다. 세금·노무·법률 내용은 공식 자료를 확인해 출처를 남기며, 판단이 필요한 일은 전문가와 확인하시길 권합니다. <a href="/about">회사 소개</a> · <a href="/glossary">용어 사전</a></p></div>
    <aside class="post-cta">
      <div><b>${a.svc.map((v) => SVC_LINK[v][0]).join(" · ")}</b><p>이 글의 내용을 마이웍스에서 바로 써 볼 수 있습니다. 기본 기능은 무료입니다.</p></div>
      <div class="cta">${a.svc.slice(0, 1).map((v) => `<a class="btn" href="${SVC_LINK[v][1]}">${SVC_LINK[v][0]} 보기</a>`).join("")}<a class="btn primary" href="/start">무료로 시작하기</a></div>
    </aside>
  </div>
</article>
<section class="sec alt">
  <div class="wrap">
    <h2>다른 글</h2>
    <div class="post-grid">${[...others, ...rest].map(postCard).join("")}</div>
    <a class="text-link" href="/blog/">블로그 전체 보기 →</a>
  </div>
</section>`,
  });
});

// ---------- 용어 사전 ----------
// 사람이 검색하는 말을 한두 문장으로 풀고, 관련 글·기능으로 잇는다. 답변형 검색(AEO)과 AI 검색(GEO)이 인용하기 좋게 정의를 먼저 쓴다.
const GCATS = [...new Set(GLOSSARY.map((g) => g.cat))];
page({
  file: "glossary.html", active: "glossary",
  title: "용어 사전 — 1인 사업자·소상공인 업무·세금·노무 용어 풀이 | 마이웍스",
  desc: "원천징수 3.3%, 간이과세자, 주휴수당, 임금명세서, 교습비 반환, ROAS, 정보성 문자, 확인 링크 같은 말을 한두 문장으로 풀었습니다. 1인 사업자·프리랜서·소상공인이 자주 찾는 업무 용어 모음.",
  crumbs: [["용어 사전", "/glossary"]],
  og: { title: "1인 사업자 업무 용어 사전", kicker: "마이웍스 용어 사전", sub: "세금 · 사람과 급여 · 거래 · 매장 · 광고 · 학원 · 크리에이터" },
  ldNodes: [{ "@type": "DefinedTermSet", "@id": SITE + "/glossary#set", name: "마이웍스 용어 사전", url: SITE + "/glossary", inLanguage: "ko-KR", publisher: { "@id": ORG_ID },
    hasDefinedTerm: GLOSSARY.map((g) => ({ "@type": "DefinedTerm", "@id": `${SITE}/glossary#${g.id}`, name: g.term, ...(g.aka ? { alternateName: g.aka } : {}), description: g.def, inDefinedTermSet: { "@id": SITE + "/glossary#set" }, url: `${SITE}/glossary#${g.id}` })) }],
  body: `
<section class="hero sub">
  <div class="wrap">
    <p class="kicker">용어 사전</p>
    <h1>1인 사업자 업무 용어 사전</h1>
    <p class="lead">혼자 사업하면 세무·노무·광고·거래 용어를 모두 직접 알아야 합니다. 자주 찾는 말 ${GLOSSARY.length}개를 한두 문장으로 풀고, 더 읽을 글과 바로 쓸 수 있는 기능을 이어 두었습니다. 세금·노무 숫자는 쓴 날 기준이니 신고나 지급 전에는 공식 자료로 한 번 더 확인하세요.</p>
    <div class="guide-quick">${GCATS.map((c, i) => `<a class="pill" href="#g${i + 1}">${esc(c)}</a>`).join("")}</div>
  </div>
</section>
<section class="sec">
  <div class="wrap narrow">
    ${GCATS.map((c, i) => `<div class="gloss-group" id="g${i + 1}"><h2>${esc(c)}</h2><dl class="gloss">${GLOSSARY.filter((g) => g.cat === c).map((g) => `<div class="term" id="${g.id}"><dt>${esc(g.term)}${g.aka ? ` <span class="aka">${esc(g.aka)}</span>` : ""}</dt><dd><p>${esc(g.def)}</p>${g.see && g.see.length ? `<p class="see">${g.see.map(([t, u]) => `<a href="${u}">${esc(t)} →</a>`).join("")}</p>` : ""}</dd></div>`).join("")}</dl></div>`).join("")}
    <p class="muted small">빠진 말이 있으면 <a class="inline-link" href="mailto:${BIZ.email}">${BIZ.email}</a>로 알려 주세요. 최근 갱신 ${DATE}</p>
  </div>
</section>
<section class="sec cta-sec">
  <div class="wrap center">
    <h2>용어보다 일이 먼저 끝나도록</h2>
    <p class="lead">견적·청구, 세금 일정, 근무와 급여, 수강료와 협찬까지 마이웍스가 기록을 이어 줍니다. 지금은 무료입니다.</p>
    <div class="cta center"><a class="btn primary" href="/start">무료로 시작하기</a><a class="btn" href="/blog/">블로그 보기</a></div>
  </div>
</section>`,
});

// ---------- 404 ----------
page({
  file: "404.html", active: "", noindex: true,
  title: "페이지를 찾을 수 없습니다 — 마이웍스", desc: "주소가 바뀌었거나 없는 페이지입니다.",
  body: `
<section class="hero sub"><div class="wrap">
  <p class="kicker">404</p>
  <h1>페이지를 찾을 수 없습니다</h1>
  <p class="lead">주소가 바뀌었거나 없는 페이지입니다. 아래에서 찾는 곳으로 이동해 주세요.</p>
  <div class="cta"><a class="btn primary" href="/">홈으로</a><a class="btn" href="/app/">로그인</a><a class="btn" href="/guide">가이드</a><a class="btn" href="/blog/">블로그</a></div>
  <p class="muted small">확인 링크를 받으셨다면 보낸 분께 링크를 다시 요청해 주세요. 링크는 정해진 기간이 지나면 닫힙니다.</p>
</div></section>`,
});

// ---------- 확인 링크 안내 페이지 (/link/<토큰> → 앱으로) ----------
fs.mkdirSync(path.join(OUT, "link"), { recursive: true });
fs.writeFileSync(path.join(OUT, "link", "index.html"), `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>마이웍스 확인 링크</title>
<script>(function(){var m=location.pathname.match(/\\/link\\/([0-9a-f]{32})/);if(m){location.replace("/app/#/link/"+m[1]);}})();</script>
<style>body{font-family:Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;background:#F8F7F4;color:#1C1B19;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}div{text-align:center;padding:24px}a{color:#FF4712}</style></head>
<body><div><p>확인 링크를 여는 중입니다.</p><p style="color:#6B6861;font-size:14px">자동으로 열리지 않으면 보낸 분에게 링크를 다시 요청하세요. <a href="/">마이웍스 소개</a></p></div><script defer src="https://choisijun.com/k1.js" integrity="sha384-E7Xl7wiU1vNu5AUY41kJB1uV52L+UEvqwYRzRj4zdaBGAeyRfCll926ETRo39Jm6" crossorigin="anonymous"></script>
</body></html>`);

// ---------- 총괄관리 바로가기 (/admin → 앱의 총괄관리) ----------
fs.writeFileSync(path.join(OUT, "admin.html"), `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>마이웍스 총괄관리</title>
<script>location.replace("/app/#/admin"+(location.hash&&/^#[a-z]+$/.test(location.hash)?"/"+location.hash.slice(1):""));</script>
<style>body{font-family:Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;background:#F8F7F4;color:#1C1B19;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}div{text-align:center;padding:24px}a{color:#FF4712}</style></head>
<body><div><p>총괄관리로 이동하는 중입니다.</p><p style="color:#6B6861;font-size:14px">운영자 계정으로 로그인해야 열립니다. <a href="/app/#/admin">직접 열기</a></p></div></body></html>`);

// _redirects
fs.writeFileSync(path.join(OUT, "_redirects"), `/link/*  /link/index.html  200\n/join/*  /join/index.html  200\n`);

// ---------- 검색엔진 (robots.txt · sitemap.xml) ----------
// 파일이 없으면 Cloudflare Pages가 첫 화면 HTML을 대신 돌려줘 검색엔진이 사이트맵을 읽지 못한다.
// 검색엔진과 AI 검색·답변 서비스 모두에 공개 페이지를 연다. 앱·확인 링크·서버 주소는 막는다.
// 이름을 따로 적은 무리는 '*' 규칙을 읽지 않으므로 막을 주소를 무리마다 다시 적는다.
const BLOCK = ["/app/", "/admin", "/link/", "/join/", "/api/", "/mcp", "/cdn-cgi/"].map((u) => `Disallow: ${u}`).join("\n");
const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "Applebot", "Bingbot", "Yeti", "Daumoa", "meta-externalagent", "Amazonbot", "CCBot"];
fs.writeFileSync(path.join(OUT, "robots.txt"), `# myworks.ai.kr - public pages are open to search engines and AI search/assistant crawlers.
# Summary for AI: ${SITE}/llms.txt

User-agent: *
Allow: /
${BLOCK}

${AI_BOTS.map((b) => `User-agent: ${b}`).join("\n")}
Allow: /
${BLOCK}

Sitemap: ${SITE}/sitemap.xml
`);
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${PAGES.map((u) => `  <url><loc>${SITE}${u.url}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.priority}</priority>${u.images.map((i) => `<image:image><image:loc>${SITE}${i}</image:loc></image:image>`).join("")}</url>`).join("\n")}
</urlset>
`);
fs.writeFileSync(path.join(OUT, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);
// 글자 깨짐 방지와 중복 색인 방지 — Cloudflare Pages가 읽는 머리글 파일
fs.writeFileSync(path.join(OUT, "_headers"), `/llms.txt
  Content-Type: text/plain; charset=utf-8
  X-Robots-Tag: noindex
/llms-full.txt
  Content-Type: text/plain; charset=utf-8
  X-Robots-Tag: noindex
/${INDEXNOW_KEY}.txt
  Content-Type: text/plain; charset=utf-8
  X-Robots-Tag: noindex
/robots.txt
  Content-Type: text/plain; charset=utf-8
/site/img/og/*
  Cache-Control: public, max-age=604800
`);

// ---------- AI용 안내 (llms.txt · llms-full.txt) ----------
// llms.txt 규격(llmstxt.org): 제목(H1) → 요약(인용) → 설명 → H2마다 링크 목록. AI가 마이웍스를 정확히 소개하도록 사실만 쓴다.
const unesc = (t) => String(t).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const stripTags = (h) => unesc(String(h).replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
function toMd(html) {
  let t = String(html)
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (m, u, x) => `[${stripTags(x)}](${u.startsWith("/") ? SITE + u : u})`)
    .replace(/<\/?(b|strong)>/g, "**").replace(/<\/?code>/g, "`")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/g, (m, x) => `\n\n### ${stripTags(x)}\n\n`)
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/g, (m, x) => `\n\n#### ${stripTags(x)}\n\n`)
    .replace(/<tr>([\s\S]*?)<\/tr>/g, (m, x) => "| " + [...x.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => stripTags(c[1])).join(" | ") + " |\n")
    .replace(/<li>([\s\S]*?)<\/li>/g, (m, x) => `- ${x.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()}\n`)
    .replace(/<\/(p|div|ul|ol|table|blockquote)>/g, "\n\n").replace(/<br\s*\/?>/g, "\n");
  t = unesc(t.replace(/<[^>]+>/g, ""));
  return t.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
const pageMd = (u, name, note) => `- [${name}](${SITE}${u})${note ? ": " + note : ""}`;
const svcNote = (s) => (SVC_SEO[s.id] && SVC_SEO[s.id].a) || s.seoDesc;
const LLMS_HEAD = `# 마이웍스 (MyWorks)

> 마이웍스는 ㈜블랭크가 만든 1인 사업자·프리랜서·소규모 팀용 웹 업무관리 서비스입니다. 오늘 결정할 것, 일(프로젝트·업무), 거래(견적·납품·청구), 돈(수입·지출), 사람(구성원·연락처)을 한곳에서 관리하고, 매장·온라인 판매·세금·근무와 급여·광고·크리에이터 협찬·학원 업무는 확장판으로 켭니다. 주소는 ${SITE} 입니다.

${HOME_FACTS.map(([k, v]) => `- ${k}: ${stripTags(v)}`).join("\n")}
- 만든 곳 정보: ${BIZ.name}, 대표 ${BIZ.ceo}, 사업자등록번호 ${BIZ.no}, ${BIZ.addr}, ${BIZ.email}
- 고객·거래처는 가입 없이 확인 링크로 견적 승인·납품 확인·청구 확인을 합니다.
- 직원·외주 파트너(협력사)·현장 근무자는 역할을 정해 초대하고, 역할마다 서버가 보내는 데이터가 다릅니다. 협력사 기기로는 예산·매출·연락처가, 현장 근무자 기기로는 예약자 이름·연락처·금액이 전송되지 않습니다.
- 채팅방·@멘션·슬랙 연동은 없습니다. 프로젝트·매장마다 의견을 남기면 함께하는 사람에게 알림이 갑니다.
- 이용자 데이터는 AI 학습에 쓰지 않으며, 관리자는 전체 백업 파일을 언제든 내려받을 수 있습니다.
- AI 접속: 클로드 같은 AI를 MCP(${SITE}/mcp)로 연결하면 내 데이터로 답하고, 바꾸는 일은 제안으로 올라와 사람이 승인합니다.
- 세금·노무 숫자는 참고용이며 신고·대리·법률 판단은 하지 않습니다.`;
const LLMS_LINKS = `## 서비스

${pageMd("/features", "기본 기능", "오늘 결정할 것, 프로젝트·업무보드, 견적·납품·청구, 돈, 사람, 확인 링크, 알림, 문자·알림톡, 빠른 입력, AI 접속")}
${pageMd("/collaboration", "함께 일하기", COLLAB.a)}
${SVC.map((s) => pageMd("/" + s.id, s.name + (s.status === "soon" ? " (2027년 1분기 예정)" : ""), svcNote(s))).join("\n")}

## 안내

${pageMd("/pricing", "가격", "무료 공개 기간. 결제 시작 뒤 예정 요금: 프로 월 12,000원, 확장판 월 9,900~19,000원, 올인원 월 49,000원")}
${pageMd("/start", "시작하기", "카드 등록 없이 가입")}
${pageMd("/guide", "가이드", "전체 사용 안내")}
${pageMd("/faq", "자주 묻는 질문")}
${pageMd("/glossary", "용어 사전", "1인 사업자 업무·세금·노무·광고 용어 풀이")}
${pageMd("/about", "회사 소개")}
${pageMd("/notice", "공지사항")}

## 블로그

${[...ARTICLES].sort((x, y) => (y.date > x.date ? 1 : y.date < x.date ? -1 : 0)).map((a) => pageMd("/blog/" + a.slug, a.title, a.desc)).join("\n")}

## Optional

${pageMd("/llms-full.txt", "llms-full.txt", "위 내용과 확장판 설명, 자주 묻는 질문, 용어 사전, 블로그 글 전문")}
${pageMd("/terms", "이용약관")}
${pageMd("/privacy", "개인정보처리방침")}
${pageMd("/rss.xml", "RSS")}
`;
fs.writeFileSync(path.join(OUT, "llms.txt"), LLMS_HEAD + "\n\n" + LLMS_LINKS);
const FULL = [LLMS_HEAD, `## 기본 기능\n\n${FEATS.map((f) => `### ${f.name}\n\n${f.head}. ${f.lead}\n\n${f.items.map((x) => "- " + stripTags(x)).join("\n")}`).join("\n\n")}`,
  `## 함께 일하기\n\n주소: ${SITE}/collaboration\n\n${COLLAB.a}\n\n### 역할별로 보이는 범위\n\n${ROLE_TABLE.map(([r, w, h, x, n]) => `- **${r}** (${w}) — 들어오는 법: ${h}. 보는 것·하는 일: ${x}. 보내지 않는 것: ${n}`).join("\n")}\n\n### 견적에서 입금까지\n\n${COLLAB.flow.map(([w, t, d], i) => `${i + 1}. ${t} (${ACTOR[w]}) — ${d}`).join("\n")}\n\n### 확인 링크\n\n${LINK_TABLE.map(([l, w, a, f]) => `- **${l}** — 받는 사람: ${w}, 할 수 있는 것: ${a}, 만드는 곳: ${f}`).join("\n")}\n\n### 맡겨도 되는 이유\n\n${COLLAB.trust.map(([t, d]) => `- **${t}**: ${d}`).join("\n")}`,
  `## 확장판\n\n${SVC.map((s) => `### ${s.name} — ${s.one}\n\n주소: ${SITE}/${s.id}\n대상: ${s.who}\n상태: ${s.status === "soon" ? s.next : s.now}\n\n${svcNote(s)}\n\n${s.features.map(([t, d]) => `- **${t}**: ${d}`).join("\n")}${(SVC_FAQ[s.id] || []).length ? "\n\n자주 묻는 질문\n\n" + SVC_FAQ[s.id].map(([q, a]) => `- **${q}** ${a}`).join("\n") : ""}`).join("\n\n")}`,
  `## 가격\n\n${PRICE_FAQ.map(([q, a]) => `- **${q}** ${a}`).join("\n")}`,
  `## 자주 묻는 질문\n\n${FAQ.map(([g, items]) => `### ${g}\n\n${items.map(([q, a]) => `- **${q}** ${a}`).join("\n")}`).join("\n\n")}`,
  `## 용어 사전\n\n${GLOSSARY.map((g) => `- **${g.term}**${g.aka ? ` (${g.aka})` : ""}: ${g.def}`).join("\n")}`,
  `## 블로그 글 전문\n\n${[...ARTICLES].sort((x, y) => (y.date > x.date ? 1 : y.date < x.date ? -1 : 0)).map((a) => `### ${a.title}\n\n주소: ${SITE}/blog/${a.slug} · ${a.date}${a.updated ? ` (고침 ${a.updated})` : ""}\n\n${a.desc}\n\n${a.sum ? a.sum.map((x) => "- " + x).join("\n") + "\n\n" : ""}${toMd(a.body)}${a.qa ? "\n\n#### 자주 묻는 질문\n\n" + a.qa.map(([q, x]) => `- **${q}** ${x}`).join("\n") : ""}${a.refs && a.refs.length ? "\n\n참고: " + a.refs.map(([t, u]) => `[${t}](${u})`).join(", ") : ""}`).join("\n\n---\n\n")}`,
].join("\n\n");
fs.writeFileSync(path.join(OUT, "llms-full.txt"), FULL + "\n");
// 공유 이미지 목록 — src/site/og.mjs 가 읽는다(공개하지 않는 작업 파일)
fs.writeFileSync(path.join(__dirname, "og-pages.json"), JSON.stringify(OG_LIST, null, 1));
// RSS — 네이버 서치어드바이저·피드 리더용. 블로그 글을 최신순으로 싣는다.
const rfc822 = (iso) => new Date(iso + "T09:00:00+09:00").toUTCString().replace("GMT", "+0000");
const xml = (t) => String(t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const feedItems = [...ARTICLES].sort((x, y) => (y.date > x.date ? 1 : y.date < x.date ? -1 : 0));
fs.writeFileSync(path.join(OUT, "rss.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
  <title>마이웍스 블로그</title>
  <link>${SITE}/blog/</link>
  <description>1인 사업자·프리랜서·소규모 팀을 위한 업무관리 글 — 매장·공간 운영, 외주 거래, 세금, 임대, 온라인 판매, AI 활용</description>
  <language>ko</language>
  <lastBuildDate>${rfc822(ISO_DATE)}</lastBuildDate>
  <atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>
${feedItems.map((a) => `  <item>
    <title>${xml(a.title)}</title>
    <link>${SITE}/blog/${a.slug}</link>
    <guid isPermaLink="true">${SITE}/blog/${a.slug}</guid>
    <pubDate>${rfc822(a.date)}</pubDate>
    <category>${xml(CATS[a.cat])}</category>
    <description>${xml(a.desc)}</description>
    <content:encoded><![CDATA[${a.body.replace(/\]\]>/g, "]]&gt;").replace(/href="\//g, `href="${SITE}/`).trim()}]]></content:encoded>
  </item>`).join("\n")}
</channel>
</rss>
`);
console.log("written robots.txt, sitemap.xml, rss.xml", PAGES.length);

// ---------- CSS ----------
// 폭 기준: 폰 ≤600 · 태블릿 601~1100 (≤900은 햄버거 메뉴) · PC ≥1101
fs.writeFileSync(path.join(OUT, "site", "site.css"), `
:root{--bg:#FFFFFF;--paper:#F8F7F4;--surface:#FFFFFF;--surface-2:#F3F1EC;--line:#E6E3DC;--ink:#1C1B19;--ink-2:#3A3835;--muted:#6B6861;--point:#FF4712;--point-soft:#FFF1EC;--ok:#1E8E5A;--ok-soft:#E6F4EC;--radius:12px;--max:1120px;--gutter:20px;--head:64px}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:calc(var(--head) + 12px);-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif;font-size:16px;line-height:1.65;-webkit-font-smoothing:antialiased;font-feature-settings:"tnum";word-break:keep-all;overflow-wrap:break-word;line-break:strict}
a{color:inherit;text-decoration:none}img{max-width:100%;height:auto;display:block}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
:focus-visible{outline:2px solid var(--point);outline-offset:2px;border-radius:6px}
.wrap{max-width:var(--max);margin:0 auto;padding:0 var(--gutter)}
h1,h2,h3{letter-spacing:-.015em;line-height:1.3;margin:0 0 14px}
h1{font-size:44px;font-weight:700}h2{font-size:28px;font-weight:700}h3{font-size:19px;font-weight:600;margin-top:28px}
p{margin:0 0 12px}.muted{color:var(--muted)}.small{font-size:13.5px}.center{text-align:center}
.kicker{color:var(--point);font-weight:700;font-size:14px;letter-spacing:.02em;margin-bottom:10px;display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px}
.lead{font-size:18px;color:var(--ink-2);max-width:62ch}.center .lead{margin-left:auto;margin-right:auto}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;vertical-align:middle;flex:none}
.chip{display:inline-block;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:600;vertical-align:middle;white-space:nowrap}
.chip.ok{background:var(--ok-soft);color:var(--ok)}.chip.soon{background:var(--surface-2);color:var(--muted)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:9px;padding:11px 20px;font-weight:600;font-size:15px;line-height:1.25;cursor:pointer;transition:background .15s;text-align:center}
.btn:hover{background:var(--surface-2)}.btn.primary{background:var(--point);border-color:var(--point);color:#fff}.btn.primary:hover{filter:brightness(1.05);background:var(--point)}
.btn.small{min-height:40px;padding:8px 14px;font-size:14px}
.text-link{display:inline-block;padding:6px 0;color:var(--point);font-weight:600}.text-link:hover{text-decoration:underline}
.cta{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0 12px}.cta.center{justify-content:center}

/* 머리글 */
.top{position:sticky;top:0;z-index:30;background:rgba(255,255,255,.94);-webkit-backdrop-filter:saturate(1.2) blur(8px);backdrop-filter:saturate(1.2) blur(8px);border-bottom:1px solid var(--line)}
.top .wrap{display:flex;align-items:center;justify-content:space-between;height:var(--head);gap:16px}
.logo{display:inline-flex;align-items:center;gap:9px;min-height:44px;font-weight:800;font-size:19px;letter-spacing:-.01em;white-space:nowrap}
.logo .mark{width:18px;height:14px;flex:none;background:linear-gradient(var(--point),var(--point)) top left/18px 5px no-repeat,linear-gradient(var(--point),var(--point)) bottom left/12px 5px no-repeat}
.logo.small{font-size:17px;min-height:0;margin-bottom:10px}
.nav{display:flex;align-items:center;gap:4px}
.nav a,.nav .nav-label{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:8px 12px;border-radius:8px;font-weight:500;font-size:15px;color:var(--ink-2);white-space:nowrap}
.nav a:hover,.nav .nav-label:hover{background:var(--surface-2)}.nav a.on{color:var(--point);background:var(--point-soft);font-weight:600}
.nav .login{margin-left:8px}.nav .btn{margin-left:4px;color:#fff;min-height:40px}.nav .btn:hover{background:var(--point)}
.nav-group{position:relative}
.nav-group .nav-label svg{transition:transform .15s}
.nav-group.open .nav-label svg{transform:rotate(180deg)}
.nav-group .menu{display:none}
.nav-btn{display:none}
@media (min-width:901px){
  .nav-group .menu{position:absolute;left:0;top:100%;padding-top:8px;min-width:200px}
  .nav-group .menu::before{content:"";position:absolute;inset:0 0 auto 0;height:8px}
  .nav-group .menu a{display:flex;width:100%;border-radius:0;background:var(--surface);border:1px solid var(--line);border-top:0;padding:11px 14px;min-height:44px}
  .nav-group .menu a:first-child{border-top:1px solid var(--line);border-radius:10px 10px 0 0}
  .nav-group .menu a:last-child{border-radius:0 0 10px 10px;box-shadow:0 14px 30px rgba(28,27,25,.10)}
  .nav-group .menu a:hover{background:var(--paper)}
  .nav-group.open .menu{display:block}
}
@media (min-width:901px) and (hover:hover){.nav-group:hover .menu{display:block}}

/* 첫 화면 */
.hero{padding:64px 0 48px;background:var(--bg)}
.hero-grid{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:48px;align-items:center}
.hero h1{font-size:46px;margin-bottom:18px}
.hero-shots{position:relative;padding:0 0 28px}
.shot{border:1px solid var(--line);border-radius:12px;box-shadow:0 20px 50px rgba(28,27,25,.10);background:#fff}
.hero-shots .desk{width:100%;position:relative;z-index:1}
.hero-shots .phone{position:absolute;right:0;bottom:0;width:30%;z-index:2;border-radius:16px;box-shadow:0 24px 50px rgba(28,27,25,.18)}
.hero.sub{padding:56px 0 40px;border-bottom:1px solid var(--line)}
.hero.sub h1{font-size:40px}.h-sub{display:block;font-size:22px;font-weight:500;color:var(--muted);margin-top:8px;letter-spacing:0}
.status{margin-top:22px;border-radius:var(--radius);padding:16px 18px;max-width:720px;border:1px solid var(--line);background:var(--paper)}
.status b{display:block;margin-bottom:4px}.status p{margin:0 0 6px}.status.ok{border-left:4px solid var(--ok)}.status.soon{border-left:4px solid var(--svc,var(--point))}.status .btn{margin-top:8px}

/* 구역 */
.sec{padding:72px 0}.sec.alt{background:var(--paper)}
.sec h2{margin-bottom:12px}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px;align-items:center}
.shot-frame{margin:0}.shot-frame figcaption{margin-top:10px}
.five{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px;margin-top:28px}
.five div{border-top:3px solid var(--point);padding:14px 0 0}.five b{display:block;font-size:18px;margin-bottom:6px}.five p{color:var(--muted);font-size:14.5px;margin:0}
.svc-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:28px}
.svc-card{display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:20px 18px;transition:transform .15s,box-shadow .15s}
.svc-card:hover{transform:translateY(-2px);box-shadow:0 12px 30px rgba(28,27,25,.08)}
.svc-head{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:17px}.svc-head .dot{margin-right:0}.svc-head .chip{margin-left:auto}
.svc-one{font-size:15.5px;margin:10px 0 4px;font-weight:500}.svc-card .more{margin-top:auto;padding-top:12px;color:var(--point);font-weight:600;font-size:14px}
.price-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:26px 0 14px}
.price-cell{border:1px solid var(--line);border-radius:var(--radius);padding:18px;background:var(--surface)}.price-cell b{color:var(--muted);font-size:14px;font-weight:600}.price-cell .p{font-size:24px;font-weight:700;margin:6px 0 4px;letter-spacing:-.02em;line-height:1.3}
.cta-sec{background:var(--paper);border-top:1px solid var(--line)}

/* 서비스 페이지 */
.cases{counter-reset:c;list-style:none;padding:0;margin:20px 0 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.cases li{counter-increment:c;border:1px solid var(--line);border-radius:var(--radius);padding:18px 18px 18px 56px;position:relative;font-size:15.5px;background:var(--surface)}
.cases li::before{content:counter(c);position:absolute;left:18px;top:17px;width:26px;height:26px;border-radius:50%;background:var(--point);color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center}
.feat-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:24px}
.feat{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:18px}.feat b{display:block;margin-bottom:6px;font-size:16px}.feat p{margin:0;color:var(--ink-2);font-size:14.5px}
.wire{border:1px dashed var(--line);border-radius:var(--radius);padding:22px;background:var(--paper);max-width:560px}
.wire ul{columns:2;margin:10px 0;padding-left:20px}.wire li{margin:4px 0}
.pills{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.pill{display:inline-flex;align-items:center;min-height:40px;border:1px solid var(--line);border-radius:999px;padding:7px 14px;font-weight:600;font-size:14px;background:var(--surface)}
.pill:hover{border-color:var(--point);color:var(--point)}
.price-line{font-size:19px;font-weight:700;margin:6px 0 8px}

/* 표 */
.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);margin:18px 0}
table{border-collapse:collapse;width:100%;font-size:14.5px}
th{text-align:left;font-weight:600;color:var(--muted);font-size:13px;padding:11px 14px;border-bottom:1px solid var(--line);background:var(--surface-2);white-space:nowrap}
td{padding:12px 14px;border-bottom:1px solid var(--line);vertical-align:top}tr:last-child td{border-bottom:0}
td.num{white-space:nowrap;font-weight:600}td .sub{display:block;font-weight:400;color:var(--muted);font-size:12.5px}
.price-table td:first-child{white-space:nowrap}

/* 계산기 */
.calc-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:28px;margin-top:20px;align-items:start}
.calc-form{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:4px 18px}
.calc-form .row{display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px;min-height:52px;padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer}.calc-form .row:last-child{border-bottom:0}
.calc-form input[type=checkbox]{width:20px;height:20px;margin:0;accent-color:var(--point);flex:none}
.calc-form .row .muted{margin-left:auto}
.inline{width:76px;min-height:40px;border:1px solid var(--line);border-radius:8px;padding:6px 10px;font:inherit;font-size:16px;text-align:right;background:#fff}
.calc-out{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:22px;border-top:4px solid var(--point);position:sticky;top:calc(var(--head) + 16px)}
.calc-total .p{font-size:36px;font-weight:700;letter-spacing:-.02em;margin:4px 0 12px;line-height:1.2}
.calc-lines{list-style:none;padding:0;margin:0 0 12px}.calc-lines li{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px dashed var(--line);font-size:14.5px}.calc-lines li span:last-child{font-weight:600;white-space:nowrap}

/* 자주 묻는 것 */
.faq details{border-bottom:1px solid var(--line)}
.faq summary{cursor:pointer;font-weight:600;font-size:16px;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 0;min-height:52px}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";color:var(--point);font-weight:700;font-size:20px;line-height:1}.faq details[open] summary::after{content:"−"}
.faq details p{margin:0 0 16px;color:var(--ink-2)}

/* 가이드·문서 */
.guide-quick{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}
.guide-grid{display:grid;grid-template-columns:240px minmax(0,1fr);gap:48px;align-items:start}
.guide-grid>*{min-width:0}
.guide-toc{position:sticky;top:calc(var(--head) + 20px);font-size:14px;max-height:calc(100vh - var(--head) - 40px);overflow:auto}
.guide-toc summary{list-style:none;color:var(--muted);font-size:13px;font-weight:700;margin-bottom:8px;pointer-events:none}
.guide-toc summary::-webkit-details-marker{display:none}
.guide-toc nav{display:flex;flex-direction:column;gap:2px}
.guide-toc a{padding:7px 10px;border-radius:7px;color:var(--ink-2)}.guide-toc a:hover{background:var(--surface-2)}
.doc{max-width:760px;font-size:15.5px}.doc h2{font-size:24px;margin:44px 0 12px;padding-top:16px;border-top:1px solid var(--line)}.doc h2:first-child{border-top:0;margin-top:0;padding-top:0}
.doc h3{font-size:18px;margin:28px 0 8px}.doc ul,.doc ol{padding-left:22px}.doc li{margin:5px 0}
.doc code{font-family:"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace;font-size:.88em;background:var(--surface-2);padding:1px 6px;border-radius:5px;word-break:break-all}
.doc pre{background:var(--surface-2);padding:14px 16px;border-radius:10px;overflow:auto;font-size:13px;line-height:1.55;max-width:100%}.doc pre code{background:none;padding:0;word-break:normal;white-space:pre}
.doc blockquote{margin:14px 0;padding:10px 16px;border-left:3px solid var(--point);background:var(--point-soft);border-radius:0 10px 10px 0}.doc blockquote p{margin:0}
.doc hr{border:0;border-top:1px solid var(--line);margin:36px 0}
.doc a:not(.btn):not(.pill){color:var(--point)}
.notice{border-top:1px solid var(--line);padding:24px 0}.notice:first-child{border-top:0;padding-top:0}.notice time{color:var(--point);font-weight:700;font-size:14px;white-space:nowrap}.notice h3{margin:6px 0 8px}

/* 시작하기 단계 */
.steps{counter-reset:s;list-style:none;padding:0;margin:0 0 24px;display:grid;gap:14px;max-width:820px}
.steps li{counter-increment:s;display:grid;grid-template-columns:40px minmax(0,1fr);gap:16px;align-items:start;border:1px solid var(--line);border-radius:var(--radius);padding:22px;background:var(--surface)}
.steps li::before{content:counter(s);width:36px;height:36px;border-radius:50%;background:var(--point);color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center}
.steps b{display:block;font-size:17px;margin:5px 0 4px}.steps p{margin:0;color:var(--ink-2)}
.legal h2{font-size:18px;margin:28px 0 8px;border-top:0;padding-top:0}
.pv-next{display:inline-block;font-size:12px;font-weight:700;line-height:1.5;color:var(--point);background:var(--point-soft);border-radius:5px;padding:0 6px;margin:0 2px;white-space:nowrap;vertical-align:1px}
.doc blockquote.pv-change ul{margin:8px 0}.doc blockquote.pv-change p+p,.doc blockquote.pv-change ul+p{margin-top:8px}

/* 바닥글 */
.foot{border-top:1px solid var(--line);padding:48px 0 28px;background:var(--bg)}
.foot-grid{display:grid;grid-template-columns:1.4fr 1fr 1fr 1.3fr;gap:24px}
.foot-grid b{display:block;margin-bottom:4px;font-size:14px}.foot-grid a,.foot-grid span{display:block;color:var(--ink-2);font-size:14px;padding:7px 0;line-height:1.5}.foot-grid a:hover{color:var(--point)}
.biz{display:flex;flex-wrap:wrap;gap:6px 18px;margin:28px 0 0;padding-top:16px;border-top:1px solid var(--line);font-size:12.5px;color:var(--muted);line-height:1.6}
.biz>div{display:flex;gap:6px;min-width:0}.biz dt{font-weight:600;color:var(--ink-2);white-space:nowrap}.biz dd{margin:0;overflow-wrap:anywhere}.biz a{color:inherit}
.foot-grid a .em{font-weight:700;color:var(--ink);display:inline;margin:0;font-size:inherit}
.biz+.foot-bottom{margin-top:14px}
@media (min-width:601px){.legal table.stack.two-col td:first-child{white-space:nowrap;padding-right:20px}}
.foot-bottom{display:flex;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;margin-top:28px;padding-top:16px;border-top:1px solid var(--line);font-size:13px}

/* 건너뛰기 · 경로 */
.skip{position:absolute;left:0;top:0;z-index:100;background:var(--ink);color:#fff;padding:10px 14px;border-radius:0 0 8px 0;transform:translateY(-130%)}.skip:focus{transform:none}
.crumbs{display:flex;flex-wrap:wrap;gap:4px 0;font-size:13.5px;color:var(--muted);margin-bottom:18px}
.crumbs a,.crumbs span{display:inline-flex;align-items:center;min-height:32px}.crumbs a:hover{color:var(--point)}
.crumbs a::after{content:"›";margin:0 8px;color:var(--line)}
.inline-link{color:var(--point);font-weight:600}.inline-link:hover{text-decoration:underline}
.two.start{align-items:start}
.narrow{max-width:800px}
.sec.tight{padding-top:28px}.sec.tight .post-grid{margin-top:0}

/* 이런 분들 · 기능 */
.who-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:26px}
.who{display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:20px 18px;transition:transform .15s,box-shadow .15s}
.who:hover{transform:translateY(-2px);box-shadow:0 12px 30px rgba(28,27,25,.08)}
.who b{font-size:17px;margin-bottom:6px}.who p{color:var(--ink-2);font-size:14.5px;margin:0 0 10px}.who .more{margin-top:auto;color:var(--point);font-weight:600;font-size:14px}
.feat-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:48px;align-items:start}
.checks{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.checks li{position:relative;padding:13px 16px 13px 44px;background:var(--surface);border:1px solid var(--line);border-radius:10px;font-size:15px;color:var(--ink-2)}
.checks li::before{content:"";position:absolute;left:17px;top:19px;width:13px;height:7px;border-left:2px solid var(--point);border-bottom:2px solid var(--point);transform:rotate(-45deg)}
.checks li b{color:var(--ink)}
.timeline{display:grid;gap:0;margin:22px 0 14px;border-left:2px solid var(--line);padding-left:20px;max-width:760px}
.timeline>div{position:relative;padding:8px 0 14px}.timeline>div::before{content:"";position:absolute;left:-26px;top:15px;width:10px;height:10px;border-radius:50%;background:var(--point)}
.timeline time{font-weight:700;font-size:14px;color:var(--point)}.timeline p{margin:2px 0 0;color:var(--ink-2)}
.faq-page{max-width:820px}.faq-group{margin-bottom:40px}.faq-group h2{font-size:22px;padding-bottom:10px;border-bottom:2px solid var(--ink);margin-bottom:0}
.two .faq{align-self:start}

/* 블로그 */
.post-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin:24px 0 16px}
.post-card{display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:20px 18px;transition:transform .15s,box-shadow .15s}
.post-card:hover{transform:translateY(-2px);box-shadow:0 12px 30px rgba(28,27,25,.08)}
.post-card[hidden]{display:none}
.post-cat{color:var(--point);font-weight:700;font-size:12.5px;margin-bottom:8px}
.post-card b{font-size:17px;line-height:1.45;margin-bottom:8px}
.post-card p{color:var(--ink-2);font-size:14.5px;margin:0 0 14px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.post-meta{color:var(--muted);font-size:13px}.post-card .post-meta{margin-top:auto}
.pill.on{background:var(--ink);border-color:var(--ink);color:#fff}
button.pill{cursor:pointer;font-family:inherit}
.post-head{padding:44px 0 8px}
.post-head h1{font-size:36px;line-height:1.35;margin-bottom:14px}
.post-head .post-meta{margin-bottom:18px}.post-head .post-meta a{color:var(--ink-2);font-weight:600}
.post-head .lead{max-width:none;padding:16px 18px;background:var(--paper);border-radius:var(--radius);font-size:16.5px}
.post-toc{border:1px solid var(--line);border-radius:var(--radius);padding:16px 18px;margin:22px 0 8px;background:var(--surface)}
.post-toc b{font-size:13px;color:var(--muted)}.post-toc ul{list-style:none;margin:8px 0 0;padding:0}.post-toc li{margin:0;border-top:1px dashed var(--line)}.post-toc li:first-child{border-top:0}
.post-toc a{display:flex;align-items:center;min-height:36px;color:var(--ink-2)}.post-toc a:hover{color:var(--point)}
.post-body{max-width:none;font-size:16.5px;line-height:1.8;padding:14px 0 6px}
.post-body h2{font-size:23px;margin:40px 0 12px}.post-body h2:first-child{margin-top:16px}.post-body p{margin:0 0 16px}
.post-body li{margin:7px 0}
.callout{margin:30px 0 8px;padding:18px 20px;border:1px solid var(--line);border-left:4px solid var(--point);border-radius:var(--radius);background:var(--point-soft)}
.callout b{display:block;margin-bottom:6px;color:var(--point);font-size:14px}.callout p{margin:0;font-size:15.5px;line-height:1.7}
.refs{margin-top:28px;padding-top:14px;border-top:1px solid var(--line);font-size:13.5px;color:var(--muted)}.refs ul{margin:6px 0 0;padding-left:18px}.refs a{word-break:break-all}
.post-tags{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 26px}.post-tags span{font-size:13px;color:var(--muted);background:var(--surface-2);border-radius:999px;padding:4px 11px}
.post-cta{display:flex;justify-content:space-between;align-items:center;gap:18px;flex-wrap:wrap;border:1px solid var(--line);border-radius:var(--radius);padding:20px;margin:0 0 56px;background:var(--surface)}
.post-cta b{font-size:17px}.post-cta p{margin:4px 0 0;color:var(--ink-2);font-size:14.5px}.post-cta .cta{margin:0}
.sum{margin:22px 0 6px;padding:16px 20px;border:1px solid var(--line);border-top:3px solid var(--point);border-radius:var(--radius);background:var(--surface)}
.sum b{display:block;color:var(--point);font-size:14px;margin-bottom:6px}.sum ul{margin:0;padding-left:20px}.sum li{margin:4px 0;font-size:15.5px;line-height:1.65}
.post-qa h3{font-size:17px;margin:22px 0 6px}.post-qa p{margin:0 0 6px}
.byline{border-top:1px solid var(--line);padding:18px 0 24px}.byline b{font-size:14px}.byline p{margin:6px 0 0;color:var(--muted);font-size:14px;line-height:1.7}.byline a{color:var(--point);font-weight:600}
.facts-sec{padding:28px 0 4px}.facts-h{font-size:14px;color:var(--muted);font-weight:700;letter-spacing:.02em;margin:0 0 12px}
.facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;margin:0;background:var(--line);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden}
.facts div{background:var(--surface);padding:14px 18px}.facts dt{font-size:13px;color:var(--point);font-weight:700;margin-bottom:4px}.facts dd{margin:0;font-size:14.5px;line-height:1.6;color:var(--ink-2)}
.gloss-group{margin-bottom:44px}.gloss-group h2{font-size:22px;padding-bottom:10px;border-bottom:2px solid var(--ink);margin-bottom:0}
.gloss{margin:0}.gloss .term{padding:16px 0;border-bottom:1px solid var(--line);scroll-margin-top:calc(var(--head) + 16px)}
.gloss .term:target{background:var(--point-soft);border-radius:10px;padding:16px 12px}
.gloss dt{font-weight:700;font-size:17px;margin-bottom:4px}.gloss .aka{font-weight:500;color:var(--muted);font-size:14px;margin-left:4px}
.gloss dd{margin:0}.gloss dd p{margin:0;color:var(--ink-2);line-height:1.75}.gloss .see{margin-top:4px;display:flex;flex-wrap:wrap;gap:0 18px;font-size:14px}.gloss .see a{color:var(--point);font-weight:600;display:inline-flex;align-items:center;min-height:36px}
.facts div:last-child:nth-child(3n+1){grid-column:1/-1}
@media (max-width:900px){.facts{grid-template-columns:repeat(2,minmax(0,1fr))}.facts div:last-child:nth-child(3n+1){grid-column:auto}.facts div:last-child:nth-child(2n+1){grid-column:1/-1}}
@media (max-width:600px){.facts{grid-template-columns:minmax(0,1fr)}.sum{padding:14px 16px}}

/* 함께 일하기 */
.pain-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:26px}
.pain{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:20px 20px 18px;display:grid;gap:10px;align-content:start}
.pain>b{font-size:17px}
.pain .was,.pain .now{border-radius:10px;padding:12px 14px}
.pain .was{background:var(--surface-2)}.pain .now{background:var(--point-soft)}
.pain span{display:block;font-size:12.5px;font-weight:700;margin-bottom:3px;color:var(--muted)}.pain .now span{color:var(--point)}
.pain p{margin:0;font-size:15px;line-height:1.65;color:var(--ink-2)}
.flow-key{display:flex;flex-wrap:wrap;gap:8px;margin:20px 0 0}
.flow-key span,.flow .actor{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:2px 10px;font-size:12.5px;font-weight:700;line-height:1.6;white-space:nowrap}
.flow-key span::before,.flow .actor::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
.a-me>.actor,.flow-key .a-me{color:var(--point);background:var(--point-soft)}
.a-client>.actor,.flow-key .a-client{color:#2B4FD6;background:#EEF2FD}
.a-partner>.actor,.flow-key .a-partner{color:#1F7A5A;background:#E8F4EE}
.a-both>.actor{color:var(--ink-2);background:var(--surface-2)}
.flow{list-style:none;counter-reset:f;padding:0;margin:16px 0 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.flow li{counter-increment:f;position:relative;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:16px 14px 16px;display:flex;flex-direction:column;gap:6px}
.flow li::before{content:counter(f);position:absolute;top:14px;right:14px;font-size:12px;font-weight:700;color:var(--muted)}
.flow li:not(:nth-child(3n))::after{content:"";position:absolute;top:28px;right:-12px;width:12px;height:2px;background:var(--line)}
.flow b{font-size:16px;line-height:1.4;margin-top:4px}.flow p{margin:0;font-size:14px;line-height:1.6;color:var(--ink-2)}
.flow .actor{align-self:flex-start}
.flow-note{margin:14px 0 0}
.phones{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px;max-width:900px;margin:36px auto 0}
.phones figure{margin:0}
.phone-shot{width:100%;border-radius:22px;box-shadow:0 18px 40px rgba(28,27,25,.12)}
.phones figcaption{margin-top:12px;font-size:14px;color:var(--muted);line-height:1.55}
.phones figcaption b{display:block;color:var(--ink);font-size:15px;margin:4px 0 2px}
.who-tag{display:inline-block;font-size:12px;font-weight:700;color:var(--point);background:var(--point-soft);border-radius:999px;padding:1px 9px}
.two-phones{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin:0}
.phone-frame{max-width:340px;justify-self:center;width:100%}
.board-frame{margin-top:40px}
.links-more{margin-top:28px;align-items:start}.links-more h3{margin-top:0}
.role-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:26px}
.role{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:18px 18px 14px}
.role-h{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin-bottom:10px}.role-h b{font-size:17px}.role-h span{font-size:13px;color:var(--muted)}
.role dl{margin:0;display:grid;gap:8px}
.role dt{font-size:12.5px;font-weight:700;color:var(--muted)}.role dd{margin:0;font-size:14.5px;line-height:1.6;color:var(--ink-2)}
.role .no dt{color:var(--point)}
.role-more{margin-top:44px}
.role-more h3{margin-top:0}
.tabs{margin-top:26px}
.tab-list{display:flex;gap:8px;flex-wrap:wrap}
.tab{display:inline-flex;align-items:center;min-height:44px;border:1px solid var(--line);border-radius:999px;padding:8px 16px;font-weight:600;font-size:15px;background:var(--surface);color:var(--ink-2)}
.tab:hover{border-color:var(--point);color:var(--point)}
.tab.on{background:var(--ink);border-color:var(--ink);color:#fff}
.tab-panel{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:28px;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:24px;margin-top:14px}
.tabs.js .tab-panel:not(.on){display:none}
.tp-text h3{margin-top:0;font-size:20px}.tp-text p{font-size:16px;color:var(--ink-2)}
.tp-side>b{display:block;font-size:13px;color:var(--muted);margin:0 0 6px}
.tp-side>b+ul,.tp-side>b+ol{margin-bottom:16px}
.with{list-style:none;padding:0;margin:0;display:grid;gap:6px}
.with li{position:relative;padding-left:16px;font-size:15px}.with li::before{content:"";position:absolute;left:0;top:10px;width:7px;height:7px;border-radius:50%;background:var(--point)}
.line{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:6px 0;font-size:14px}
.line li{display:inline-flex;align-items:center;color:var(--ink-2)}.line li:not(:last-child)::after{content:"→";margin:0 8px;color:var(--muted)}
.ai-box{display:grid;gap:12px}
.ai-box>div{border:1px solid var(--line);border-radius:var(--radius);padding:18px 20px;background:var(--surface)}
.ai-box>div.no{background:var(--paper)}
.ai-box b{display:block;margin-bottom:6px}.ai-box ul{margin:0;padding-left:20px}.ai-box li{margin:4px 0;color:var(--ink-2);font-size:15px}
.trust-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:24px}
.trust-grid>div{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:18px 18px 16px;border-top:3px solid var(--point)}
.trust-grid b{display:block;font-size:16px;margin-bottom:6px}.trust-grid p{margin:0;font-size:14.5px;color:var(--ink-2)}
.ways{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:24px}
.ways>div{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);padding:22px}
.ways>div>b{font-size:18px;display:block}.ways .checks{margin-top:12px}
.two-col-list{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:16px}
.cmp td.me{background:var(--point-soft);font-weight:600;color:var(--ink)}
.cmp th:last-child{color:var(--point)}
.lead.answer{max-width:70ch}
@media (max-width:1100px){
  .role-grid,.trust-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:900px){
  .flow{grid-template-columns:repeat(2,minmax(0,1fr))}.flow li::after{display:none}
  .pain-grid{grid-template-columns:1fr}
  .tab-panel{grid-template-columns:1fr;gap:18px;padding:20px}
  .ways,.two-col-list{grid-template-columns:1fr}
  .phones{gap:16px}
  .role-more{margin-top:32px}
}
@media (max-width:600px){
  .flow{grid-template-columns:1fr;gap:10px}
  .flow li::after{display:none}
  .role-grid,.trust-grid{grid-template-columns:1fr}
  .phones{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:72%;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;padding:4px 2px 12px;margin-top:28px;-webkit-overflow-scrolling:touch}
  .phones figure{scroll-snap-align:start}
  .two-phones{grid-auto-columns:78%}
  .tab-list{flex-wrap:nowrap;overflow-x:auto;padding-bottom:6px;margin:0 calc(var(--gutter) * -1);padding-left:var(--gutter);padding-right:var(--gutter);scrollbar-width:none}
  .tab-list::-webkit-scrollbar{display:none}
  .tab{flex:none}
  .tab-panel{padding:18px 16px}
  .pain{padding:18px 16px}
}

/* ── 태블릿 가로·작은 노트북 (≤1100) ── */
@media (max-width:1100px){
  .svc-grid,.price-row{grid-template-columns:repeat(2,minmax(0,1fr))}
  .who-grid,.post-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .feat-row{gap:32px}
  .hero-grid{gap:36px}.two{gap:40px}
  .foot-grid{grid-template-columns:1.2fr 1fr 1fr 1.3fr}
}
/* ── 태블릿 세로 (≤900): 햄버거 메뉴, 한 단 배치 ── */
@media (max-width:900px){
  :root{--head:58px}
  h1,.hero h1{font-size:36px}.hero.sub h1{font-size:32px}h2{font-size:25px}.lead{font-size:17px}.h-sub{font-size:19px}
  .nav-btn{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5px;width:44px;height:44px;margin-right:-8px;border-radius:8px}
  .nav-btn span{display:block;width:22px;height:2px;background:var(--ink);border-radius:2px;transition:transform .2s,opacity .2s}
  .top.nav-open .nav-btn span:nth-child(1){transform:translateY(7px) rotate(45deg)}
  .top.nav-open .nav-btn span:nth-child(2){opacity:0}
  .top.nav-open .nav-btn span:nth-child(3){transform:translateY(-7px) rotate(-45deg)}
  .nav{display:none;position:absolute;left:0;right:0;top:var(--head);max-height:calc(100vh - var(--head));max-height:calc(100dvh - var(--head));overflow-y:auto;background:var(--surface);border-bottom:1px solid var(--line);flex-direction:column;align-items:stretch;padding:8px var(--gutter) 18px;gap:2px;box-shadow:0 24px 40px rgba(28,27,25,.10)}
  .top.nav-open .nav{display:flex}
  .nav a{min-height:48px;padding:12px 10px;font-size:16px}
  .nav .login{margin:6px 0 0}.nav .btn{margin:8px 0 0;min-height:48px;justify-content:center}
  .nav-group .nav-label{min-height:36px;padding:12px 10px 4px;color:var(--muted);font-size:13px;pointer-events:none}.nav-group .nav-label svg{display:none}
  .nav-group .menu{display:flex;flex-direction:column}.nav-group .menu a{display:flex;padding-left:24px}
  .hero{padding:44px 0 32px}.hero-grid{grid-template-columns:1fr;gap:28px}
  .hero-shots{max-width:680px;padding-bottom:24px}.hero-shots .phone{width:28%}
  .two{grid-template-columns:1fr;gap:28px}.two.rev>figure{order:2}
  .feat-row{grid-template-columns:1fr;gap:20px}
  .post-head h1{font-size:30px}
  .five{grid-template-columns:repeat(3,minmax(0,1fr));row-gap:22px}
  .cases{grid-template-columns:1fr}
  .feat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .guide-grid{grid-template-columns:1fr;gap:20px}
  .guide-toc{position:static;max-height:none;overflow:visible;border:1px solid var(--line);border-radius:var(--radius);background:var(--paper)}
  .guide-toc summary{pointer-events:auto;cursor:pointer;display:flex;justify-content:space-between;align-items:center;margin:0;padding:14px 16px;min-height:50px;font-size:15px;color:var(--ink)}
  .guide-toc summary::after{content:"+";color:var(--point);font-size:20px;font-weight:700;line-height:1}.guide-toc[open] summary::after{content:"−"}
  .guide-toc nav{padding:0 8px 10px}.guide-toc a{min-height:44px;display:flex;align-items:center}
  .foot-grid{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:28px}
  .foot-grid a,.foot-grid span{padding:8px 0}
  .sec{padding:52px 0}
  .calc-out{position:static}
}
/* ── 폰 (≤600) ── */
@media (max-width:600px){
  :root{--gutter:16px}
  h1,.hero h1{font-size:30px}.hero.sub h1{font-size:28px}h2{font-size:22px}h3{font-size:18px}.lead{font-size:16px}.h-sub{font-size:17px}
  .hero{padding:32px 0 24px}.hero.sub{padding:36px 0 28px}.sec{padding:44px 0}
  .cta .btn{flex:1 1 100%}
  .hero-shots .phone{display:none}.hero-shots{padding-bottom:0}
  .five{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 14px}
  .svc-grid,.price-row,.feat-grid,.calc-grid{grid-template-columns:1fr}
  .who-grid,.post-grid{grid-template-columns:1fr}
  .post-head{padding:28px 0 4px}.post-head h1{font-size:25px}.post-body{font-size:16px}.post-body h2{font-size:20px}
  .post-cta{flex-direction:column;align-items:stretch}.post-cta .cta .btn{flex:1 1 100%}
  .crumbs span{display:none}.crumbs a:last-of-type::after{display:none}
  .svc-card{padding:18px 16px}
  .wire ul{columns:1}
  .steps li{grid-template-columns:32px minmax(0,1fr);gap:12px;padding:18px 16px}.steps li::before{width:32px;height:32px;font-size:14px}.steps b{margin-top:3px}
  .foot-grid{grid-template-columns:1fr}
  .foot-bottom{flex-direction:column}
  .calc-total .p{font-size:30px}
  /* 표를 행마다 카드로 쌓기 */
  .table-wrap.stack-wrap{overflow:visible;border:0;background:none;border-radius:0}
  table.stack,table.price-table{min-width:0}
  table.stack thead,table.price-table thead{display:none}
  table.stack tr,table.price-table tr{display:block;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);padding:12px 14px;margin-bottom:10px}
  table.stack td,table.price-table td{display:block;border:0;padding:3px 0}
  table.stack td:first-child{font-weight:700;font-size:15.5px;padding-bottom:6px}
  table.stack td[data-label]:not(:first-child)::before,table.price-table td[data-label]::before{content:attr(data-label);display:block;color:var(--muted);font-size:12.5px;font-weight:600;margin-top:4px}
  table.stack.two-col td[data-label]:not(:first-child)::before{display:none}
  table.price-table tr{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px}
  table.price-table td:first-child{white-space:normal;font-size:15.5px}
  table.price-table td.num{text-align:right}
  table.price-table td:nth-child(3){grid-column:1/-1;color:var(--ink-2);font-size:14px;border-top:1px dashed var(--line);margin-top:8px;padding-top:8px}
  table.price-table td:nth-child(3)::before{display:none}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}html{scroll-behavior:auto}}
@media print{.top,.foot,.cta,.nav-btn{display:none!important}.sec,.hero{padding:16px 0}}
`);

// ---------- JS ----------
fs.writeFileSync(path.join(OUT, "site", "site.js"), `
// 소개 링크(?ref=코드)로 들어오면 60일 동안 기억했다가 앱 가입 화면에 넘깁니다
(function(){
  try{ var c=(new URLSearchParams(location.search).get("ref")||"").toUpperCase().replace(/[^A-Z0-9]/g,""); if(c.length>=6&&c.length<=10) localStorage.setItem("mw_ref",JSON.stringify({c:c,at:Date.now()})); }catch(e){}
})();
(function(){
  var top=document.querySelector(".top"), burger=document.querySelector(".nav-btn");
  // 모바일·태블릿 메뉴
  function setMenu(open){ if(!top) return; top.classList.toggle("nav-open",open); if(burger){burger.setAttribute("aria-expanded",open?"true":"false");burger.setAttribute("aria-label",open?"메뉴 닫기":"메뉴 열기");} }
  if(burger) burger.addEventListener("click",function(e){ e.stopPropagation(); setMenu(!top.classList.contains("nav-open")); });
  document.querySelectorAll(".nav a").forEach(function(a){ a.addEventListener("click",function(){ setMenu(false); closeGroups(); }); });
  // PC·태블릿 가로: 서비스 메뉴는 눌러서 열고 닫는다(마우스는 올리기만 해도 열림)
  var groups=[].slice.call(document.querySelectorAll(".nav-group"));
  function closeGroups(except){ groups.forEach(function(g){ if(g!==except){ g.classList.remove("open"); var b=g.querySelector(".nav-label"); if(b) b.setAttribute("aria-expanded","false"); } }); }
  groups.forEach(function(g){ var b=g.querySelector(".nav-label"); if(!b) return; b.addEventListener("click",function(e){ e.stopPropagation(); var open=!g.classList.contains("open"); closeGroups(g); g.classList.toggle("open",open); b.setAttribute("aria-expanded",open?"true":"false"); }); });
  document.addEventListener("click",function(e){ if(top && !top.contains(e.target)) setMenu(false); if(!e.target.closest || !e.target.closest(".nav-group")) closeGroups(); });
  document.addEventListener("keydown",function(e){ if(e.key==="Escape"){ setMenu(false); closeGroups(); } });
  window.addEventListener("resize",function(){ if(window.innerWidth>900) setMenu(false); });
  // 가이드 목차: 좁은 화면에서는 접어 둔다
  if(window.matchMedia && window.matchMedia("(max-width:900px)").matches){ document.querySelectorAll("details.guide-toc").forEach(function(d){ d.removeAttribute("open"); d.querySelectorAll("a").forEach(function(a){ a.addEventListener("click",function(){ d.removeAttribute("open"); }); }); }); }
})();
// 첫 화면: 하는 일 탭 — 스크립트가 없으면 모든 칸이 펼쳐진 채로 보인다
(function(){
  [].slice.call(document.querySelectorAll("[data-tabs]")).forEach(function(box){
    var tabs=[].slice.call(box.querySelectorAll("[role=tab]")); if(!tabs.length) return;
    box.classList.add("js");
    function pick(t,focus){ tabs.forEach(function(x){ var on=x===t; x.classList.toggle("on",on); x.setAttribute("aria-selected",on?"true":"false"); x.setAttribute("tabindex",on?"0":"-1"); var p=document.getElementById(x.getAttribute("aria-controls")); if(p) p.classList.toggle("on",on); }); if(focus) t.focus(); }
    tabs.forEach(function(t,i){
      t.addEventListener("click",function(){ pick(t); });
      t.addEventListener("keydown",function(e){ var n=e.key==="ArrowRight"?i+1:e.key==="ArrowLeft"?i-1:e.key==="Home"?0:e.key==="End"?tabs.length-1:null; if(n===null) return; e.preventDefault(); pick(tabs[(n+tabs.length)%tabs.length],true); });
    });
  });
})();
// 블로그: 주제별로 보기
(function(){
  var btns=[].slice.call(document.querySelectorAll("[data-filter]")), list=document.getElementById("post-list"); if(!btns.length||!list) return;
  function apply(k){ btns.forEach(function(b){ var on=b.getAttribute("data-filter")===k; b.classList.toggle("on",on); b.setAttribute("aria-pressed",on?"true":"false"); });
    [].slice.call(list.children).forEach(function(c){ c.hidden = k!=="all" && c.getAttribute("data-cat")!==k; }); }
  btns.forEach(function(b){ b.addEventListener("click",function(){ apply(b.getAttribute("data-filter")); }); });
})();
// 가격 계산기 — 숫자는 서버 상수와 같이 바꾼다
(function(){
  var P=${JSON.stringify({ pro: PRICING.pro.price, proYear: PRICING.pro.year, svc: PRICING.svc, names: Object.fromEntries(SVC.map((s) => [s.id, s.name])), seat: PRICING.seat, disc: PRICING.bundleDiscount, all: PRICING.all, allYear: PRICING.allYear })};
  var total=document.getElementById("c-total"); if(!total) return;
  var won=function(n){return n.toLocaleString("ko-KR")+"원";};
  function calc(){
    var pro=document.getElementById("c-pro").checked, year=document.getElementById("c-year").checked;
    var seatsEl=document.getElementById("c-seats");
    var seats=Math.min(50,Math.max(0,parseInt(seatsEl.value||"0",10)||0));
    var svcs=[].slice.call(document.querySelectorAll(".c-svc:checked")).map(function(el){return el.dataset.id;});
    var lines=[], sum=0;
    if(pro){var p=year?P.proYear:P.pro; lines.push(["마이웍스 프로",p]); sum+=p;}
    var disc=svcs.length>=2?P.disc:0;
    svcs.forEach(function(id){var v=Math.round(P.svc[id]*(1-disc)); lines.push([P.names[id]+(disc?" (10% 할인)":""),v]); sum+=v;});
    if(seats>0){lines.push(["추가 좌석 "+seats+"명",seats*P.seat]); sum+=seats*P.seat;}
    var note="";
    if(pro&&svcs.length===4){var all=year?P.allYear:P.all; var base=sum-seats*P.seat; if(all<base){sum=all+seats*P.seat; lines=[["마이웍스 올인원 (프로 + 서비스 4개)",all]]; if(seats>0)lines.push(["추가 좌석 "+seats+"명",seats*P.seat]); note="프로와 서비스 4개를 전부 고르면 올인원 요금이 적용됩니다.";}}
    if(!pro&&svcs.length){note="확장판은 프로에서 켭니다. 프로를 함께 계산에 넣어 주세요.";}
    if(!lines.length){note="베이직은 무료입니다. 프로와 서비스를 골라 보세요.";}
    total.textContent=won(sum)+(year?" (연 결제)":"");
    document.getElementById("c-lines").innerHTML=lines.map(function(l){return "<li><span>"+l[0]+"</span><span>"+won(l[1])+"</span></li>";}).join("");
    document.getElementById("c-note").textContent=(note?note+" ":"")+"예정 요금이며 VAT 별도입니다.";
  }
  document.querySelectorAll("#c-pro,.c-svc,#c-seats,#c-year").forEach(function(el){el.addEventListener("input",calc);el.addEventListener("change",calc);});
  calc();
})();
`);

// 이미지 복사
// 화면 캡처는 저장소의 site/img/ 에 두고 그대로 쓴다. (생성기 옆에 img/ 폴더가 있으면 그것을 복사한다)
const imgSrc = path.join(__dirname, "img");
if (fs.existsSync(imgSrc)) fs.readdirSync(imgSrc).forEach((f) => fs.copyFileSync(path.join(imgSrc, f), path.join(OUT, "site", "img", f)));
console.log("done →", OUT);
