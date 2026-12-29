# Starlight Land

브라우저에서 바로 실행되는 1인칭 심리 공포 탐색 게임입니다. 시작 화면에서 '이야기'와 '맵 둘러보기'(순간 이동, 밝게 보기, 문 자유 개폐)를 고릅니다 (three.js 0.170, 빌드 과정 없음).

- 실행: 이 폴더에서 `python3 -m http.server 8080` 후 `http://localhost:8080` (파일을 직접 더블클릭하면 열리지 않습니다)
- 검증: `node tests/verify.mjs` (도로 완주, 건물 진입, 잠금 차단, 담장 이탈 여부), `node tests/story.mjs` (아이템, 문서, 단서 연결)

## 구조
| 파일 | 역할 |
|---|---|
| `js/data/park.js` | **배치 데이터.** 지형 언덕, 도로, 광장, 다리, 계단, 담장, 건물, 선로, 지하 방의 위치와 높이. 맵 수정은 대부분 여기서 |
| `js/world/terrain.js` | 언덕과 도로 높이로 만드는 지형 격자 |
| `js/world/layout.js` | 곡선 도로, 건물 안팎 판정 등 공용 계산 |
| `js/world/build.js` | 데이터를 구조물(모양 + 충돌체)로 변환 |
| `js/world/landmarks.js` | 회전목마, 대관람차, 서커스 천막, 성탑, 선로 등 특수 형태 |
| `js/world/facade.js` | 건물 겉모습. `styleOf`가 건물마다 벽 재질, 창, 지붕 양식을 고름 |
| `js/world/materials.js` | 벽돌, 나무, 녹슨 철 등 재질 21종과 젖은 바닥 표현 |
| `js/world/mesh.js` | 부품 목록을 메시로 변환 (상자, 회전체, 휜 관, 천, 바위 등) |
| `js/world/render.js` | 구조물마다 이름 있는 Group 생성, 간판, 문, 먼 물체 숨기기 |
| `textures/`, `tools/textures.py` | 재질 그림과 그것을 만드는 스크립트 (`python3 tools/textures.py`) |
| `js/world/props.js` | 소품 모양 (가로등, 노점, 나무, 인형 등) |
| `js/world/decorate.js` | 소품 배치와 실내 소품. 길과 문을 피해 자동 배치 |
| `js/world/atmosphere.js` | 하늘, 비, 손전등, 빛무리, 웅덩이, 잡초 |
| `js/systems/` | 충돌, 플레이어, 입력, 잠금 |
| `js/data/story.js` | **이야기 데이터.** 아이템, 문서, 단서, 사건 기록, 목표, 조사할 물체 99곳의 위치. 글과 배치는 대부분 여기서 |
| `js/play/index.js` | 탐색 시스템의 중심: 진행 상태, 조사 판정, 숨기, 문틈 보기, 저장 (`RULES`에 배터리) |
| `js/play/objects.js` | 물체 종류마다 모양과 동작 (`MAKE`), 손에 쥐는 아이템 모형 (`ITEM`) |
| `js/play/doors.js` | 건물 문 56개: 여닫기, 안에서 잠그기, 쇠사슬 |
| `monsters/`, `monsters/s/` | 마스코트 6종 모델. 모양은 `이름.json`, 그림은 webp 3장. `s`는 휴대폰용으로 그림이 절반 크기. 링크의 방문자는 `.glb`를 받지 못하므로 `tools/monsters/split.py`로 나눈다 |
| `tools/monsters/` | 모델을 조각하고 굽는 원본 (C++ + Python). 구운 뒤 `split.py`로 나눈다. `make && python3 build.py ../../monsters`, 휴대폰용은 `SIZE=1024 python3 build.py ../../monsters/s` |
| `js/monsters/model.js`, `rig.js`, `actor.js` | 모델 읽기와 털/빗물 재질, 관절 조종과 걸음, 한 마리의 몸 |
| `js/monsters/rabbit.js` 등 6개 | 몬스터마다 다른 몸짓 (`pose`)과 걸음 (`gait`) |
| `js/play/monster.js` | 몬스터 공통: 몸 움직이기, 문 열기, 몸에서 나는 소리, 붙잡기 |
| `js/play/senses.js` | 몬스터의 눈과 귀. `SENSES`(마리별 시야, 청력, 속도, 수색 시간), `NOISE`(소리별 거리), `FLOOR`(바닥 배수) |
| `js/play/brain.js` | 여덟 상태: 대기, 순찰, 경계, 조사, 발견, 추격, 수색, 복귀. 그 밖에 미행(`tail`)과 응시(`haunt`) |
| `js/play/nav.js` | 벽과 문을 아는 길 찾기 (`NAV.budget` = 한 프레임에 쓰는 시간) |
| `js/play/toss.js` | 빈 깡통 줍기와 던지기. 놓인 자리는 `js/data/story.js`의 `CANS` |
| `js/play/hunters.js` | 래빗, 뭉치, 빙글이, 목화, 여럿이의 행동과 소리 |
| `js/play/cast.js` | 누가 언제 어디서 나타나는지 (`CAST`에 간격, `ZONES`에 구역), 붙잡혔을 때의 글 (`FATES`) |
| `js/play/scare.js` | 점프스케어. 언제 나타날지(`SCARE`에 간격과 상황별 확률), 장면 진행, 카메라와 빛, 여운 |
| `js/play/lens.js`, `comfort.js` | 점프스케어 동안의 화면 왜곡, 놀람 설정(소리 크기, 흔들림, 번쩍임 줄이기) |
| `js/play/gallery.js` | '맵 둘러보기'의 토끼 버튼. 몬스터 관찰을 열고, 맵 안에 놓기, 담당 놀이기구로 가기, 놀이기구 장면을 맡는다 |
| `js/play/studio.js` | 몬스터 관찰 화면: 3D 무대, 1차/4차/비교, 재생, 반복, 속도, 타임라인, 정보, 개별 소리. 이야기와 저장은 건드리지 않는다 |
| `js/play/reel.js` | 대기, 이동, 추격, 공격을 실제 게임 동작에서 그대로 떠서 원하는 시점으로 옮길 수 있게 한다 |
| `js/monsters/morphosis.js` | 변이 애니메이션 원본(6종의 구간, 몸짓, 소리, 빛, 카메라). 게임 속 장면과 관찰 화면이 함께 쓴다. 검사: `node tests/studio.mjs` |
| `js/monsters/sway.js`, `halo.js` | 귀, 옷, 머리의 관성과 윤곽을 드러내는 뒷빛 |
| `js/play/stalker.js` | 스타페이스(별님이)의 행동 (`STALKER`에 멈춤과 움직임의 길이) |
| `js/play/events.js` | 공포 이벤트와 결말 (`PACE`에 간격) |
| `js/play/ui.js`, `css/play.css` | 조사 안내, 가방, 문서 확대, 자막, 결말 화면 |
| `js/play/art.js`, `figure.js` | 전단과 포스터 그림, 옛 사진 촬영, 별님이와 아이 모형 |
| `js/audio/engine.js` | 소리 엔진: 3D 위치, 벽 차단, 잔향, 음량 그룹(`BUSES`) |
| `js/audio/space.js` | 실내외 판정, 벽이 소리를 막는 정도, 비가 부딪히는 재질 위치 |
| `js/audio/weather.js` | 비, 바람, 천둥과 번개 (`STORM`에서 간격과 거리) |
| `js/audio/places.js` | 놀이기구, 간판, 건물마다 다른 소리 |
| `js/audio/director.js` | 정적과 긴장 연출 (`PHASES`, `PEAK_GAP`, `OMEN`, `events`) |
| `sounds/`, `tools/sounds.py` | 음원과 원본을 다듬는 스크립트. 출처는 `sounds/CREDITS.txt` |
| `js/world/warm.js` | 멈춤 방지. 시작할 때 셰이더와 울림을 만들고, 플레이 중에는 다가올 장소의 그림과 모양을 조금씩 미리 올린다. 플레이 중에 조명을 켜고 끄거나 `castShadow`를 바꾸면 셰이더를 전부 다시 만드느라 멈추므로 밝기(`intensity`)로 조절한다 |
| `js/monsters/unpack.js` | 몬스터 파일을 따로 도는 워커에서 읽는다. 안 되는 기기에서는 원래 방식으로 읽는다 |
| `js/world/veil.js` | 정상과 폐허. 한 점에서 번지는 원의 안쪽이 정상으로 그려진다. 재질, 조명, 간판, 소품, 비, 소리가 이 값 하나를 본다 |
| `js/audio/gala.js` | 정상일 때의 구역별 음악과 사람들 소리 |
| `js/play/opening.js` | 처음의 정상적인 공원, 안내 방송, 회전목마를 타는 동안 썩어 가는 장면 (`LINES`, `RIDE`) |
| `js/world/gate.js`, `js/world/gateart.js` | 그랜드 게이트: 정문, 매표소, 안내센터, 입장 광장의 건물과 그림 (`inGateSite` 안에는 자동 장식을 놓지 않는다) |
| `js/play/gate.js` | 정문의 시계, 개찰구, 조형물, 방송, 다시 찾았을 때의 변화, 공포 이벤트 (`GRAND`, `HINTS`, `MOVES`) |
| `js/world/plaza.js`, `js/world/plazashops.js`, `js/world/plazaart.js` | 중앙 판타지 광장: 분수, 시계탑, 바닥, 계단, 무대, 조경 / 상점 4곳과 관리실의 안팎 / 광장 그림 (`inPlazaSite` 안에는 자동 장식을 놓지 않는다) |
| `js/play/plaza.js` | 광장의 물, 시계와 종, 별똥별 회전목마, 27분 퍼즐, 방문객, 이벤트 A~F. 간격과 거리는 `SQUARE`에서 조절 (이벤트 F의 토끼는 `echo.js`) |
| `js/play/prowl.js` | 몬스터의 발소리(`GAIT`), 뒤척임, 발견음, 추격의 시작과 끝, 문 두드림. 간격과 중복 방지는 `PROWL`. 녹음은 `tools/sounds.py`의 `tread_*`, `alarm_*`, `chase_*`, `hunt_near`, `door_bash`, `land` |
| `js/play/debuts.js` | 첫 등장 관문. 첫 등장 사건을 마친 몬스터만 일반 공간에 나온다. `monster.js`의 `appear()`가 마지막 문이고, 첫 등장 사건만 `{ debut: true }`로 지난다 |
| `js/data/haunt.js` | 환경 점프스케어의 간격(`HAUNT`), 사건 20종의 무게와 세기(`SCENES`), 물건 116개의 자리(`PROPS`) |
| `js/play/haunt.js` | 환경 점프스케어를 언제, 어디서, 무엇으로 할지. `find_이름`이 자리를 찾고 `do_이름`이 움직인다. 조용한 구간과 몰아치는 구간이 번갈아 온다 |
| `js/play/chapters.js` | 맵 둘러보기의 챕터 고르기(`CHAPTERS` 20개의 시작 자리와 진행 상태), 무적 모드. 시험 플레이(`game.trial`)는 저장하지 않는다 |
| `js/play/hauntkit.js` | 선반, 액자, 캐비닛, 텔레비전, 스피커, 장난감, 간판의 모형과 움직임. 떨어지는 물건의 물리는 `Faller` |
| `js/play/motion.js` | 몬스터의 몸무게(`MOVE`: 빨라지고 멈추고 도는 정도)와 겁주는 방식(`HABIT`: 응시, 미행, 포기한 척, 뒤늦게 찾아옴, 문 앞에서 멈춤) |
| `js/play/presence.js` | 나타나기 전의 징조, 문밖의 기척, 가까이 있을 때 떨리는 등과 손전등, 가라앉는 주변 소리. 간격은 `PRESENCE` |
| `js/monsters/actor.js` | 몸 전체에 걸리는 관성(`heave`), 걸음 섞기(`stride`), 고개와 손가락(`tail`). 마리별 크기는 각 파일의 `body` |
| `js/world/castle.js`, `castlerooms.js`, `castleart.js` | 별빛성: 층과 방의 범위(`ROOMS`), 벽, 계단, 탑, 정원, 테라스 / 방마다의 가구 / 스테인드글라스, 초상화, 별자리, 안내도 그림 |
| `js/play/castle.js` | 별빛성의 아이템 8종, 퍼즐 A~E, 승강기, 숨은 통로, 이벤트 A~F. 간격과 정답은 `PALACE`에서 조절. 진행 상태는 저장의 `castle` |
| `js/play/castlefolk.js` | 정상일 때 성 안의 직원과 방문객 14명과 대사(`PEOPLE`) |
| `js/world/carousel.js`, `steeds.js`, `carouselart.js` | 환상의 회전목마: 건물과 둘레의 시설, 지하 기계실 / 말 12, 마차 2, 어린이용 동물 4 / 별자리 그림과 정답 방향(`CONS`), 간판, 거울의 금 |
| `js/world/merry.js` | 도는 판과 탈것의 자세, 천장 별자리, 비치는 거울(`reflect`), 찻잔 |
| `js/play/carousel.js` | 회전 주기, 타고 내리기, 운영실 제어판과 CCTV, 별자리 퍼즐, 정비실, 기계실, 아이템 9종. 속도와 시간은 `CAROUSEL`에서 조절. 진행 상태는 저장의 `carousel` |
| `js/world/thrill.js` | 롤러코스터, 드롭 타워, 찻잔의 선로와 기둥과 조작실. 치수는 `COASTER`, `TOWER`, `CUPS2` |
| `js/play/rides.js` | 환경 전투: 놀이기구 10종의 조작반, 움직임, 실제 위치로 따지는 충돌, 고장과 수리. 새 놀이기구는 `Ride`를 이어받아 `acts`(조작), `bait`(몬스터가 오는 자리), `tick`을 채운다 |
| `js/play/mutate.js` | 변이 단계의 조건(`NEED`), 약점(`WEAK`), 단계마다 달라지는 감각과 속도(`tune`), 새 행동(`SKILLS`) |
| `js/play/evolve.js` | 강제 변이 장면: 1차 손상을 입은 몬스터를 정확한 순간에 맞히면 최종 단계까지 이어서 변한다. 몸짓은 `monsters/morphosis.js`, 여기에는 놀이기구마다의 충격과 빛(`SET`), 연출(`STAGE`), 카메라가 있다 |
| `js/play/plunge.js` | 관람차 추락 사건: 인형 설치, 유인, 탑승, 인형 공격, 조작, 추락, 4차 변이, 추격. `STATES`의 순서로만 넘어간다(`to`). 인형이 다 부서질 때까지 떨어뜨리지 못하면 플레이어를 찾아 뛰어내린다(`found`). 거리, 높이, 인형이 버티는 시간은 `PLUNGE`. 맵 둘러보기에서는 같은 상태 기계를 `auto()`가 대신 조작한다. 변이 몸짓은 `monsters/morphosis.js`의 `star_fall` |
| `js/play/decoy.js` | 미끼 인형: 재료 셋의 모양, 칸에 앉은 모습, 뜯기는 순서(`BITS`), 솜과 떨어진 조각 |
| `js/play/waltz.js` | 래빗과 회전목마 사건: 준비, CD, 재생, 유인, 탑승, 제어판, 방전, 4차 변이, 추격. `STATES`의 순서로만 넘어간다(`to`). 전압, 접점 구간, 들리는 거리, 음악 길이는 `WALTZ`, 둘러보기 단계는 `STEPS`. 끝나야 회전목마 기둥의 문이 열린다(`open`). 변이한 래빗의 돌진은 `hunters.js`의 `fury` |
| `js/play/waltzkit.js`, `js/play/arcs.js` | 재생 장치, 특수 제어판, 벨트, CD 보관함의 모양과 화면 / 전기 줄기와 잔상 |
| `js/play/affair.js` | 뭉치의 두 사건이 함께 쓰는 뼈대: 순서대로만 넘어가는 상태, 저장, 둘러보기의 단계 단추 |
| `js/play/meet.js` | 별똥별 떨어지기: 뭉치의 첫 등장과 첫 추격. 조절은 `MEET`, 둘러보기 단계는 `STEPS`. 저장은 `state.meet` |
| `js/play/crush.js`, `js/play/crushkit.js` | 인형 압착기: 준비, 고기 유인, 먹는 동안의 특수 작동, 유압기 파손(`crack`, `ruin`), 4차 변이, 추격 / 장치와 고기의 모양. 부서진 판은 `rides.js` Press의 `shatter`. 저장은 `state.crush` |
| `js/data/press.js` | 압착기의 준비 단계(`PREP`)와 유인 방법(`LURES`), 냉동고 자리(`FREEZER`), 먹는 시간(`CRUSH.eat`). **퍼즐과 아이템은 아직 임시**: 퍼즐이 풀리면 `game.crush.finish('단계 id')`를 부르고 그 단계의 `temp`를 지운다. 아이템은 `items`에 적는다 |
| `js/play/launch.js`, `js/play/launchkit.js` | 인간 대포: 빙글이의 첫 등장과 첫 추격. 조절은 `LAUNCH`, 둘러보기 단계는 `STEPS`. 저장은 `state.launch` / 무대 장식, 조명, 망토의 모양 |
| `js/play/rail.js`, `js/play/railkit.js` | 유령열차: 준비, 접착제, 유인, 고정, 제어반, 충돌, 무너짐, 4차 변이, 추격 / 장치와 접착제의 모양. 열차는 `rides.js` Train의 `guide`가 움직인다. 변이한 빙글이의 달리기와 바퀴 굴리기는 `hunters.js`의 `Clown.fury`, 그 뒤로도 유지되는 것은 `mutate.js`의 `tune`. |
| `js/play/wreckage.js` | 유령열차에 들이받힌 몸(Hull)과 흩어진 쇠붙이(Shard)의 물리. 세기, 마찰, 튕겨 나가는 정도는 `CRASH`. 찌그러짐은 `monsters/model.js`의 `uDent`, 다시 모이는 쇠붙이는 `monsters/wreck.js`의 `scatter`, `gather` 저장은 `state.rail` |
| `js/data/rail.js` | 유령열차의 준비 단계(`PREP`), 접착제 자리(`GLUE`), 유인 방법(`LURES`), 버티는 시간(`RAIL.hold`). **퍼즐과 세부 미션은 아직 임시**: 미션이 끝나면 `game.rail.finish('단계 id')`를 부르고 그 단계의 `temp`를 지운다 |
| `index.html`의 `#site`, `css/site.css`, `site/` | 사이트 첫 화면과 사진(게임 안에서 찍음). '입장하기'를 눌러야 게임을 불러온다(`enterSite`, `entered`). 주소 끝에 `#play`를 붙이면 바로 게임 |
| `js/play/exhibit.js`, `js/play/exhibitkit.js` | 전시 인형: 여럿이의 첫 등장(자리 바뀜, 정전, 시선, 첫 추격, 인형 사이에 숨기) / 전시대와 인형의 모양. 저장은 `state.exhibit` |
| `js/play/pincer.js`, `js/play/pincerkit.js` | 대형 집게: 준비, 마네킹의 머리, 유인, 바깥 패널, 붙잡음과 해체(시간표 `GRIP`, `DROP`), 4차 변이, 추격 / 장치의 모양. 변이한 여럿이의 추격은 `hunters.js`의 `Doll.fury`. 저장은 `state.pincer` |
| `js/monsters/pieces.js`, `js/monsters/talons.js` | 떨어진 부품의 물리와 다시 붙기 / 등에 붙은 갈고리 다리 |
| `js/data/dolls.js` | 전시 인형의 자리, 첫 등장의 임무(`MISSION`), 집게의 준비 단계(`PREP`), 유인(`LURES`), 조절값(`SHOW`, `GRAB`). **임무와 퍼즐은 아직 임시**: 미션이 끝나면 `game.exhibit.finish('id')`, `game.pincer.finish('단계 id')`를 부르고 그 줄의 `temp`를 지운다 |
| `js/play/orgel.js` | 래빗의 첫 등장: 저절로 도는 회전목마의 말에 앉아 손을 흔들고, 음악이 늘어지며 판이 멎고, 불이 꺼진 뒤 내려와 짧게 쫓는다 |
| `js/play/aloft.js` | 스타페이스의 첫 등장: 관람차 칸에서 손을 흔들며 내려와 머리만 정확히 한 바퀴 돌리고, 걸어 나와 짧게 쫓는다. 바퀴는 `rides.js` Wheel의 `guide`, 문은 `plunge.js`의 `guest`를 빌려 쓴다 |
| `js/play/first.js` | 두 첫 등장의 공통 뼈대: 시작 조건, 겹침 방지, 저장과 이어 하기, 추격의 끝, 구조물 뒤로 물러나기 |
| `js/monsters/debut.js` | 두 첫 등장의 관절 몸짓(손 흔들기, 말에서 내려오기, 첫 질주, 머리 회전, 어긋난 추격). 원래 몸짓 위에 얹고 서서히 이어 붙인다 |
| `js/data/debut.js` | 두 첫 등장의 박자와 거리(`ORGEL`, `ALOFT`, `HUNT`), 머리 회전표(`TURN`). 검사는 `node tests/debut.mjs` |
| `js/play/teacup.js`, `js/play/teakit.js` | 찻잔: 목화의 첫 등장(인형 사이에 섞임, 보지 않는 사이에 달라지는 고개, 회전과 반대로 도는 목, 급정지, 내려오기)과 첫 추격 / 운전 일지, 차단기, 비상 정지 손잡이의 모양. 찻잔은 `rides.js` Cups의 `guide`가 움직인다. 저장은 `state.teacup` |
| `js/play/clock.js`, `js/play/clockkit.js` | 대형 괘종시계: 준비, 방울 유인, 쇠고리, 바깥 패널, 특수 작동, 충돌, 무너짐(시간표 `FALL`), 4차 변이, 추격 / 시계 몸통과 장치의 모양. 추는 `rides.js` Pendulum의 `guide`가 힘만 보태는 진자이고, 맞았는지는 추와 목뼈의 실제 자리로 정한다. 저장은 `state.clock` |
| `js/monsters/drag.js` | 무너진 목: 바닥에 떨어지고 끌리고 걸리는 밧줄 같은 물리(`Drag`)와 변이 장면의 정해 둔 모양(`SHAPE`). 변이한 목화의 추격은 `hunters.js`의 `Sheep.fury` |
| `js/data/sheep.js` | 찻잔의 임무(`MISSION`), 괘종시계의 준비 단계(`PREP`)와 톱니 자리(`GEAR`), 유인(`LURES`), 조절값(`TEA`, `LONGNECK`, `TICK`, `DRAG`). **임무와 퍼즐은 아직 임시**: 미션이 끝나면 `game.teacup.finish('id')`, `game.clock.finish('단계 id')`를 부르고 그 단계의 `temp`를 지운다 |
| `js/play/apex.js` | 최종 단계에서만 하는 행동: 걸음의 박자, 새 감각, 공격, 자기 놀이기구를 지키는 버릇, 바뀐 점프스케어 |
| `js/monsters/wreck.js` | 단계마다의 겉모습(`WRECK`: 찢어진 곳, 뒤틀린 관절, 걸음)과 맞은 순간의 몸 |
| `monsters/rabbit_w.*`, `js/monsters/dangle.js` | 래빗이 변이한 뒤의 몸과, 거기에 매달려 흔들리는 부품(빠진 눈, 가면 조각, 톱니바퀴, 전선). 모양은 `tools/monsters/rabbit_w.h`에서 고치고 `python3 build.py ../../monsters rabbit_w`로 다시 굽는다. 뼈대가 원래 래빗과 같아 움직임을 그대로 쓴다. 변이는 통째로 바꾸지 않고 `model.js`의 `uShed`(머리, 팔, 다리, 몸통이 벗겨진 정도)를 따라 조각조각 벗겨지며 이어진다. 언제 벗겨지는지는 `wreck.js`의 `peel()`(2차 무렵 시작, 4차에서 끝) |
| `monsters/star_w.*` | 스타페이스가 추락해 변이한 몸. 모양은 `tools/monsters/star_w.h`에서 고치고 `python3 build.py ../../monsters star_w`로 다시 굽는다. 별의 다섯 뿔은 `horns()`에서 하나씩 꺾는다. 망가진 뒤 머리가 한 바퀴 도는 간격과 빠르기는 `js/monsters/star.js`의 `a.spin`, 발견했을 때의 회전은 `spot`, 꺾인 팔과 목은 `wreck.js`의 `WRECK.star` |
| `monsters/bear_w.*`, `js/monsters/brood.js` | 뭉치가 변이한 뒤의 몸과, 배에서 자란 손의 움직임. 모양은 `tools/monsters/bear_w.h`에서 고치고 `python3 build.py ../../monsters bear_w`로 다시 굽는다. 손의 뼈 18개(`lit1`, `lit2`, `dig0a`~`dig4b`, `twin0`~`twin2`, `gripL`, `gripR`, `crest`)는 두 몸이 함께 쓰고, `match.py`가 원래 몸에도 넣는다. 손가락 자리는 `bear_w.h`와 `match.py` 두 곳에 같은 값으로 적혀 있다. 변이하며 자리가 옮겨 가는 관절은 `wreck.js`의 `sprouting`이 함께 옮긴다. 변이가 시작되는 자리는 `js/monsters/bear.js`의 `worn.seed`, 변이 장면에서 손을 내뻗는 정도는 `morphosis.js`의 `wreck.lunge` |
| `monsters/clown_w.*`, `js/monsters/jester.js` | 빙글이가 변이한 뒤의 몸과 움직임(춤, 노래가 멎으면 굳는 자세, 고개 꺾기, 따로 노는 눈과 손가락). 모양은 `tools/monsters/clown_w.h`에서 고치고 `python3 build.py ../../monsters clown_w`로 굽는다. 다시 구운 뒤에는 `split.py`, 이어서 `match.py`를 꼭 돌린다. 이 몸은 원래 몸보다 뼈가 길어서, `model.js`의 `GROWN`과 `wreck.js`의 `unfold`가 뼈마다 조금씩 늘리며 두 몸을 함께 키운다. |
| `tools/monsters/match.py` | 래빗, 스타페이스, 뭉치의 원래 몸과 변이한 몸을 점마다 짝지어 `monsters/*.json`에 적는다. 변이 중에 두 몸이 같은 길로 함께 휘게 하는 자료이므로, 두 몸이 바뀌면 `split.py` 뒤에 `python3 tools/monsters/match.py monsters`를 꼭 다시 돌린다 |
| `js/monsters/morphosis.js`의 `flow` | 이어지는 변이(래빗, 래빗 감전, 스타페이스, 스타페이스 추락, 뭉치, 뭉치 압착기). 불을 끄지 않고 낮추기만 하며, 부위마다 시작을 겹쳐 놓는다. 뼈가 한 프레임에 튀지 않게 하는 제한은 `actor.js`의 `supple` |
| `js/play/realm.js` | 몬스터마다 지키는 놀이기구(`HOME`)와 전용 등장. 간격은 `REALM` |
| `js/play/swarm.js` | 최종장의 집단 출현. 필요한 타격 수와 등장 간격은 `SWARM` |
| `js/play/carouselhaunt.js` | 정상일 때의 이상 현상, 폐허의 사건 A~E, 말 사이의 토끼, 광대, 인형. 간격과 비중은 `UNREST`, `EVENTS` |
| `tests/plunge.mjs` | 관람차 추락 사건의 상태 순서와 추락 변이 검사: `node tests/plunge.mjs` |
| `tests/waltz.mjs` | 회전목마 사건의 상태 순서, 조건, 이어 하기, 감전 변이 검사: `node tests/waltz.mjs` |
| `tests/bear.mjs` | 뭉치의 두 사건 검사: `node tests/bear.mjs` |
| `tests/carousel.mjs` | 회전목마의 길과 퍼즐 단서 검사: `node tests/carousel.mjs` |
| `js/play/zones.js` | 정문 간판과 날짜, 포스터, 관람차 탑승, 오락실 화면, 마스코트 보관실, 칸막이, 풍선 |
| `js/play/echo.js`, `greeter.js` | 지켜보는 토끼, 사라진 뒤의 발소리, 후반 중앙 광장 장면 (`PLAZA`) / 토끼를 장면에 세우는 도구 |
| `js/play/gadgets.js` | 휴대폰과 무전기 |
| `js/ui/map.js` | 배치도와 오른쪽 위 미니맵 |
| `js/ui/stage.js` | 가로형 무대 (크기, 세로로 든 휴대폰에서 90도 회전, UI 배율, 전체 화면) |

## 콘텐츠 추가 방법
- 정상과 폐허 바꾸기: `starlight.veil.to(반지름, 초, { at: {x, z} })`. 900이면 모두 정상, -40이면 모두 폐허. 둘러보기에서는 V 키나 오른쪽 위 반원 버튼.
- 한쪽 상태에만 있는 소품: 부품을 만들 때 `s.only('bloom', () => { ... })` 또는 `'ruin'`.
- 간판 글자 바꾸기: `starlight.view.retitle('Starlight Land', { ruin: '또 오셨네요' })`.
- 이미 나온 사건은 `state.hist`에 횟수가 남고, 많이 나온 것일수록 덜 뽑힙니다.
- 조사할 물체 추가: `story.js`의 `OBJECTS`에 `{ id, type, at: [x, z], yaw, ... }` 한 줄. 종류는 `objects.js`의 `MAKE`.
- 아이템 추가: `ITEMS`에 이름과 설명을 넣고 `OBJECTS`나 서랍(`drawers`)에 `item: 'id'`로 놓습니다. 집었을 때 일어날 일은 `then`과 `events.js`의 `item`.
- 몬스터 난이도: `senses.js`의 `SENSES`. 쉬워지게 하려면 ear, sight, dark, run을 낮추고 notice, spot을 올립니다. 플레이어 발소리 거리는 `NOISE`.
- 추적을 덜 끈질기게: `SENSES`의 `hold`(한 번 발견한 뒤 놓치지 않는 거리), `lose`(가려진 뒤 뒤쫓는 시간), `grudge`(포기하기까지의 시간)를 줄입니다. 확인: `node tests/monsters.mjs`.
- 점프스케어 빈도: `scare.js`의 `SCARE`. 드물게 하려면 `gap`을 늘리고 `chance`를 낮춥니다. 새 상황은 `this.burst('이름')`으로 부릅니다.
- 점프스케어 장면: `js/monsters/*.js`의 `scene`. `path`(얼굴의 자리), `act`(뼈와 얼굴 변형), `cam`(카메라), `beats`(추가 충격). 소리는 `tools/sounds.py`의 `scare_*`이고 파일 앞 0.3초(PRE)가 들이켜는 숨, 그다음이 충격입니다.
- 추격 음악: `js/audio/director.js`의 `playHunt`.
- 별님이의 버릇: `stalker.js`의 `STALKER`. 나타나는 간격은 `events.js`의 `PACE.hunt`.
- 다른 마스코트가 나타나는 빈도: `cast.js`의 `CAST` (need가 작을수록 자주). 버릇: `hunters.js`.
- 콘솔에서 바로 부르기: `g = starlight.game; m = g.cast.who.rabbit; await m.load(); m.appear(g.cast.spot({ r: [8, 14], seen: true }), 'idle', { stage: 3 })`. 그 뒤 상태의 흐름은 `m.trace`, 지금 상태는 `m.mode`.
- 진행은 브라우저 `localStorage`의 `starlight-save`에 저장됩니다. 지우면 처음부터.
- 건물 추가: `BUILDINGS`에 한 줄 추가하면 평평한 터, 벽, 문, 충돌, 배치도가 함께 생깁니다.
- 도로 추가: `ROADS`에 `[x, z, 높이]` 점을 넣으면 지형이 그 높이로 다듬어집니다. `curve: true`면 휘어집니다.
- 언덕 추가: `MOUNDS`에 `[x, z, 반지름, 높이]`.
- 지하 방 추가: `ROOMS`에 추가하고, 맞닿은 방의 `openings`에 통로를 냅니다.
- 화면 배치: `index.html`의 `#hud`와 `css/style.css`. 크기는 모두 `--u`(844x390이 1)에 비례합니다.
- 가로 시야각: `main.js`의 `VIEW`.
- 밝기 조절: `js/main.js`의 `MOODS.night` (hemi, moon, fog).
- 재질 지정: 부품 옵션에 `{ mat: 'brick' }`처럼 이름을 넣습니다. 이름은 `materials.js`의 `TABLE`.
- 가까이서만 보이는 세부: `s.detail(() => { ... })` 안에서 부품을 만듭니다.
- 휴대폰 부담 조절: `main.js`의 `setRoundness`, `quality`, `steps`.
- 소리 균형: `engine.js`의 `BUSES` (rain, thunder, eerie 등 그룹별 음량).
- 괴물이 다가올 때 소리로 예고: `starlight.sound.threat(0~1, {x, y, z})`. 0이면 해제.
- 소리 하나 내기: `starlight.sound.engine.shot('clang', { x, y, z, gain: .5 })`. 이름은 `sounds/index.json`.
- 천둥 치기: `starlight.sound.weather.strike(0.3)` (거리 km).
- 출시할 때: `sounds/CREDITS.txt`의 CC BY 목록을 게임 안에 계속 보여 주어야 합니다 (지금은 시작 화면의 '음원 출처').
- 장식 없이 뼈대만 보기: `build.js`의 `decorate(...)` 줄 제거.
- 문 잠금 해제: `locks.unlock('train')`. 그룹은 castle, train, factory, staff, starlight, arcade, north.
- 건물에 물건 붙이기: `scene.getObjectByName('haunted_house').add(...)`. 좌표는 맵 전체 기준입니다.
- 실행 중에는 브라우저 콘솔의 `starlight` 객체로 모든 시스템에 접근할 수 있습니다.

## 래빗의 목소리

- 대사는 `js/data/rabbitlines.js`: 세 상태(`fair` 변하기 전, `warp` 변한 뒤, `wreck` 감전과 4차 변이 뒤)와 상황(배회, 두리번거림, 흔적, 가까움, 숨을 곳, 발견, 추격, 근접, 놓침)별로 적는다. `wreck`에는 다른 상태의 말을 다시 쓰지 않는다 (검사가 막는다).
- 소리는 AI 음성 합성(Supertonic 3)이다. 대사를 고치면 `python tools/voice.py <모델 폴더> 상태_상황`으로 다시 만든다. 결과는 `sounds/rv_*.mp3`, `index.json`의 조각은 `[시작, 길이, 말이 시작되기까지]`이고 `lazy`는 지금 상태의 것만 풀어 둔다는 뜻이다.
- 언제 무슨 말을 할지는 `js/play/rabbitvoice.js`가 brain.js의 상태, 거리, 시야로 정한다. 말 사이의 틈은 `GAP`, 크기와 닿는 거리는 `HOW`, 전체 크기는 engine.js의 `BUSES.voice`.
- 한 번에 한 마디만 한다. 자막은 소리의 시계를 보고 뜨고 사라진다. 설정에 '래빗 목소리'와 '래빗 자막'이 있다. 이미 한 말의 기록은 저장의 `voice`에 남는다.
- 오르골: 회전목마의 왈츠에 불려 가는 동안과, 근처에서 오르골이 울릴 때 `js/play/uncanny.js`의 `Lull`이 래빗을 세우고 고개를 돌린다. 말은 `tune0`(부드럽게)에서 `tune1`, `tune2`(일그러짐)로 간다. `hum`은 왈츠의 구절에 맞춰 부른다.
- 감전: 비명, 정적, 귀 옆 웃음의 시각은 `js/monsters/morphosis.js`의 `rabbit_shock` `cues`, 정적은 engine.js의 `still`, 화면의 떨림은 waltz.js의 `howl`이 비명의 실제 크기를 따른다. 구간의 길이는 evolve.js `SET.waltz.len`.
- 감전된 뒤: `uncanny.js`의 `Shiver`가 머리와 가슴의 실제 각도를 보고 꺾인 순간에 관절 소리를 낸다. 귓가의 속삭임도 여기 있다. 간격은 `SHIVER`. 관절 소리는 `python tools/voice.py - joint`로 다시 만든다(합성음이 아니라 이미 있는 녹음을 엮은 것).
- 들어 보기: 맵 둘러보기의 토끼 단추에서 몬스터 정보의 '목소리', 또는 '말하기'. 검사는 `node tests/voice.mjs`.
