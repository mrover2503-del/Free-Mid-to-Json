# MIDI to Jukebox — WorldEdit JSON

GitHub Pages에 올려 Android/PC/iOS 브라우저에서 사용하는 MIDI 변환 도구입니다. Python, CDN, 별도 서버가 필요하지 않습니다.

## 배포
1. GitHub에 Public 저장소 생성.
2. ZIP을 풀고 index.html, style.css, converter.js, zip.js, app.js 등 파일을 저장소 최상위에 업로드합니다.
3. Settings → Pages → Deploy from a branch → main / (root) → Save.
4. 배포 완료 후 https://YOUR-USERNAME.github.io/REPOSITORY/ 에 접속합니다.

## 사용
1. MIDI(.mid/.midi)를 선택하고 제목/파일명을 지정합니다.
2. BPM은 비우면 첫 원본 템포를 사용합니다(정수 반올림). 고급 설정은 필요한 경우 수정합니다.
3. 변환을 누르면 선택 채널 JSON 또는 여러 채널을 담은 ZIP을 다운로드할 수 있습니다.

## 출력 규격
```json
{"format":"worldedit-jukebox-v1","title":"Test — 채널 1","bpm":120,"pitches":[8,12,13,0,0,0,0,0,0,0,0,0],"events":[5,0,2,0]}
```
- pitches: 12개 정수, 값은 0~24. 사용하지 않는 칸은 0.
- events: 0~4095의 12비트 정수. 각 비트는 해당 pitches 인덱스의 음표 시작을 나타냅니다. 0은 무음, 5는 인덱스 0과 2를 동시에 연주합니다.
- 12개 이상의 서로 다른 음높이가 필요한 경우 12개 단위로 분리합니다. 모든 채널은 동일한 시간축을 사용합니다. 각 채널 파일은 별도 JSON입니다.
- 기본적으로 모든 MIDI 트랙/채널을 합치며, 선택하면 MIDI 채널별로 분리합니다.
- MIDI 기준 F#3(54)을 노트블록 pitch 0으로 가정합니다. 0~24를 벗어나면 옥타브 보정합니다. 타악기 채널은 기본 제외합니다.
- 기본 1박당 4 스텝(16분음표, 120 BPM이면 125ms)을 가정합니다. 실제 소비자 구현이 다른 시간 간격을 사용한다면 고급 옵션을 맞춰야 합니다. JSON에는 스텝 분할을 추가로 저장하지 않습니다.
- MIDI 템포 변화는 절대 시간으로 계산한 후 단일 출력 BPM 격자로 반올림합니다.
- 음표 시작만 저장하고 길이/velocity/악기/컨트롤 이벤트는 저장하지 않습니다. 같은 스텝과 음높이에 겹친 음은 하나의 비트로 합쳐집니다.
- SMF 0, 1 및 PPQ만 지원합니다. 최대 입력 20MB, 결과 합계 400만 스텝입니다.

제공된 예제에서 확인 가능한 필드와 배열 규격은 반영했지만 원본 Python 및 WorldEdit 재생 코드를 받지 못했으므로 타이밍, 음역 매핑, 다중 파일 재생 호환성은 실제 클라이언트에서 확인해야 합니다.

## 테스트
`node --test tests.cjs`
