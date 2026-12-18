# OUTIS 5단계 검증 결과

**부분 완료.** SOMEBODY 만들기 또는 편집에서 네 모듈을 각각 선택할 수 있다. 실제 자산 계좌는 연결하지 않았다.

| 모듈 | 실행한 확인 | 남은 조건 |
|---|---|---|
| 클립클립 | 시험용 음성 두 개와 노트를 저장하고 다시 열었다. 하나만 선택해 실제 전사와 메모 포함 요약을 마쳤다. 나머지 한 개는 전사되지 않았다. 다른 시험 사용자의 해당 노트 조회는 거부됐다. | 원본은 해당 브라우저에만 있다. 브라우저 데이터 삭제 시 원본도 사라진다. 실제 휴대폰에서 마이크 권한·녹음은 별도 확인해야 한다. |
| 크로스필드 | 유럽중앙은행 환율 3개, 국내 공시, 미국 연준 발표와 날짜를 미리보기에서 받았다. AI 브리핑에 원문 링크가 붙는 것을 확인했다. 조회 실패 시 해당 출처만 조회 불가로 표시한다. | 공식 발표 중심이며 언론 기사 전체나 국내 개별 종목 주가는 제공하지 않는다. |
| AI 사용량 | OUTIS 안에서 실제 전사와 요약이 집계됐다. Claude Enterprise 연결은 시험 응답으로 요청 수·토큰·비용 집계, 암호화, 다른 사용자의 접근 거부, 인증 오류와 연결 해제 후 삭제를 확인했다. | 실제 Enterprise 조직의 조회 전용 키로는 미검증이다. 조직 소유자가 read:analytics만 부여해야 하며, 앱에서 키의 추가 권한을 자동 판별할 수 없다. OpenAI 관리자 키는 받지 않는다. |
| 외부 자산 | 미연결일 때 기준 시각을 비워 두고 ‘조회 불가’로 표시한다. 실제 자산 금액이나 거래소 키를 수집하지 않는다. | 업비트 개인 키의 외부 서비스 보관 허용, 등록 가능한 고정 접속 주소 확인 후 실제 키로 검증해야 한다. |

개인 키를 입력하는 브라우저의 소유자는 제출 시점에 자신의 요청 값을 확인할 수 있다. 입력한 키는 브라우저 저장소에 쓰지 않고, 연결 성공 후에는 끝 네 자리만 반환한다. 계정 분리는 미리보기의 시험 사용자로 검증했다. 게시 후 실제 조직 구성원 두 명으로 다시 확인해야 한다.

공식 자료: [유럽중앙은행 기준환율](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml) · [DART 공시](https://dart.fss.or.kr/api/todayRSS.xml) · [미국 연준 발표](https://www.federalreserve.gov/feeds/press_all.xml) · [Claude 조직 조회 권한](https://platform.claude.com/docs/en/manage-claude/enterprise-admin-api-key-scopes) · [Claude 집계 방식](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api) · [업비트 잔고 조회](https://docs.upbit.com/kr/reference/get-balance)
