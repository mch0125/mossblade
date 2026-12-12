import json
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "episodes") + "/"
MENU = {"cafe":[["COFFEE","$4"],["LATTE","$5"],["MUFFIN","$3"]],
        "station":[["LINE 1","→"],["LINE 2","←"],["EXIT","↑"]],
        "diner":[["BURGER","$12"],["PASTA","$15"],["SODA","$3"]],
        "market":[["MILK","$4"],["BREAD","$3"],["EGGS","$5"]],
        "hotel":[["CHECK-IN","3 PM"],["CHECK-OUT","11 AM"],["WI-FI","FREE"]]}
say = lambda who, lang, text: {"who": who, "lang": lang, "text": text}

def ep(id, theme, src, idiom, setup, hook, qnarr, A, B, wrong, react, word, word_narr, bad, good, tip, slow, rep, final_mean, reply):
    beats = [
      {"scene":"wide","pre":0.4,"hold":0.3,"say":say("cat","en",setup[0]),"sub":{"main":setup[0],"pron":setup[1],"mean":setup[2]}},
      {"scene":"wide","pre":0.1,"hold":0.7,"say":say("penguin","en",hook[0]),"sub":{"main":hook[0],"pron":hook[1]}},
      {"scene":"wide","quiz":True,"pre":0.2,"hold":0.2,"say":say("narrator","ko",qnarr[1]),"sub":{"main":qnarr[0]}},
      {"scene":"wide","quiz":True,"countdown":4,"sub":{"main":qnarr[0]}},
      {"scene":"cat","mood":{"cat":"normal"},"pre":0.2,"hold":0.4,"say":say("cat","en",wrong[0]),"sub":{"main":wrong[0],"pron":wrong[1],"mean":wrong[2]}},
      {"scene":"penguin","mood":{"penguin":"frown"},"pre":0.5,"hold":0.5,"say":say("penguin","en",react[0]),"sub":{"main":react[0],"pron":react[1],"mean":react[2]}},
      {"scene":"owl","card":{"type":"answer"},"pre":0.2,"hold":0.4,"say":say("narrator","ko","정답은 A!"),"sub":{"main":"정답은 A!"}},
      {"scene":"owl","card":{"type":"answer"},"pre":0.1,"hold":0.5,"say":say("owl","en",idiom[0]),"sub":{"main":idiom[0],"mean":A[0]}},
      {"scene":"owl","card":{"type":"word","big":word[0],"line1":word[1],"line2":word[2]},"pre":0.1,"hold":0.5,
       "say":say("narrator","ko",word_narr[1]),"sub":{"main":word_narr[0]}},
      {"scene":"cat","mood":{"cat":"normal"},"badge":{"ok":False,"text":bad[0]},"pre":0.2,"hold":0.5,"say":say("narrator","ko",bad[2]),"sub":{"main":bad[1]}},
      {"scene":"penguin","mood":{"penguin":"normal"},"badge":{"ok":True,"text":good[0]},"pre":0.2,"hold":0.5,"say":say("narrator","ko",good[2]),"sub":{"main":good[1]}},
      {"scene":"penguin","mood":{"penguin":"normal"},"pre":0.1,"hold":0.3,"say":say("narrator","ko",tip[1]),"sub":{"main":tip[0]}},
      {"scene":"penguin","mood":{"penguin":"normal"},"pre":0.1,"hold":0.5,"say":{"who":"penguin","lang":"en","chunks":slow[0],"slow":True},
       "sub":{"main":idiom[0],"pron":slow[1]}},
      {"scene":"cat","mood":{"cat":"normal"},"pre":0.2,"hold":0.2,"say":say("narrator","ko","따라 해 보세요!"),"sub":{"main":"따라 해 보세요!"}},
    ]
    for pre, hold in [(0.1,1.0),(0.0,1.0),(0.0,0.8)]:
        beats.append({"scene":"cat","mood":{"cat":"normal"},"pre":pre,"hold":hold,"say":say("cat","en",idiom[0]),"sub":{"main":idiom[0],"pron":rep}})
    beats += [
      {"scene":"final","mood":{"cat":"happy","penguin":"happy"},"pre":0.3,"hold":0.3,"say":say("cat","en",idiom[0]),"sub":{"main":idiom[0],"pron":rep,"mean":final_mean}},
      {"scene":"final","mood":{"cat":"happy","penguin":"happy"},"pre":0.1,"hold":0.4,"say":say("penguin","en",reply[0]),"sub":{"main":reply[0],"pron":reply[1],"mean":reply[2]}},
      {"scene":"final","owl":True,"mood":{"cat":"happy","penguin":"happy","owl":"happy"},"pre":0.3,"hold":0.9,
       "say":say("narrator","ko","따라 했다면 댓글에 완료!"),"sub":{"main":"따라 했다면\n댓글에 ‘완료’!"}},
    ]
    d = {"id":id,"theme":theme,"menu":MENU[theme],"header":[f"{src}에 자주 나오는 표현", f"“{idiom[1]}” 무슨 뜻?"],"beats":beats,
         "quiz":{"title":f"Q. “{idiom[1]}” 무슨 뜻?","a":{"text":A[0],"pron":A[1]},"b":{"text":B[0],"pron":B[1]}},
         "answerCard":{"text":idiom[0],"pron":idiom[2]}}
    json.dump(d, open(OUT+id+".json","w",encoding="utf-8"), ensure_ascii=False, indent=1)

ep("idiom01","cafe","미드",["I'm all ears.","I'm all ears","아임 올 이어즈"],
   ["Can I tell you something?","캔 아이 텔 유 썸띵?","얘기 하나 해도 돼?"],
   ["Sure, I'm all ears.","슈어, 아임 올 이어즈"],
   ["“I'm all ears”\n무슨 뜻일까요?","아임 올 이어즈, 무슨 뜻일까요?"],
   ["말해 봐, 잘 듣고 있어","온 신경을 귀에 집중"],["나는 귀가 커","(직역) 나는 온통 귀야"],
   ["All ears? Your ears look fine!","올 이어즈? 유어 이어즈 룩 파인!","귀가 다라고? 귀 멀쩡한데!"],
   ["No, I mean go ahead. I'm listening.","노, 아이 민 고 어헤드. 아임 리스닝","아니, 말해 보라고. 듣고 있어."],
   ["all ears","올 이어즈 = 온몸이 귀","그만큼 집중해서 듣는다"],
   ["all ears는 온몸이 귀일 만큼\n집중해서 듣는다는 뜻","올 이어즈는 온몸이 귀일 만큼 집중해서 듣는다는 뜻이에요"],
   ["직역 ‘나는 온통 귀야’ → 어색해요","‘귀가 다’라고\n직역하면 안 돼요","귀가 다라고 직역하면 안 돼요"],
   ["Go ahead, I'm all ears = 어서 말해 봐","‘어서 말해 봐’ 하고\n관심을 보일 때 써요","어서 말해 봐 하고 관심을 보일 때 써요"],
   ["all ears는\n‘올리어즈’처럼 이어서","올 이어즈는 올리어즈처럼 이어서"],
   [["I'm","all ears."],"아임·올리어즈"],"아임 올리어즈",
   "말해 봐, 잘 듣고 있어",
   ["Okay, so here's the thing…","오케이, 쏘 히어즈 더 띵…","좋아, 그게 말이야…"])

ep("idiom02","station","미드",["Break a leg!","Break a leg","브레이크 어 레그!"],
   ["I have a job interview today.","아이 해브 어 잡 인터뷰 투데이","나 오늘 면접 있어"],
   ["Oh, break a leg!","오, 브레이크 어 레그!"],
   ["“Break a leg”\n무슨 뜻일까요?","브레이크 어 레그, 무슨 뜻일까요?"],
   ["행운을 빌어, 잘하고 와!","응원하는 인사"],["다리 부러져라!","(직역) 다리를 부러뜨려"],
   ["What? You want me to get hurt?","왓? 유 원트 미 투 겟 허트?","뭐? 나 다치라고?"],
   ["No! It means good luck!","노! 잇 민즈 굿 럭!","아니! 행운을 빈다는 뜻이야!"],
   ["break a leg","브레이크 어 레그 = 행운을 빌어","공연 전 배우들끼리 하던 인사"],
   ["break a leg는\n‘행운을 빌어’라는 뜻이에요","브레이크 어 레그는 행운을 빌어라는 뜻이에요"],
   ["직역 ‘다리 부러져라’ → 오해!","‘다리 부러져라’가\n아니에요!","다리 부러져라가 아니에요"],
   ["면접 · 발표 · 공연 전에 = Break a leg!","면접, 발표, 공연 전에\n응원으로 써요","면접, 발표, 공연 전에 응원으로 써요"],
   ["break a는\n‘브레이커’처럼 이어서","브레이크 어는 브레이커처럼 이어서"],
   [["Break a","leg!"],"브레이커·레그"],"브레이커 레그!",
   "잘하고 와, 행운을 빌어!",
   ["Thanks! I'll do my best.","땡스! 아일 두 마이 베스트","고마워! 최선을 다할게"])

ep("idiom03","diner","미드",["I'm on the fence.","I'm on the fence","아임 온 더 펜스"],
   ["Are you going to the party?","아 유 고잉 투 더 파티?","너 파티 갈 거야?"],
   ["Hmm, I'm on the fence.","흠, 아임 온 더 펜스"],
   ["“I'm on the fence”\n무슨 뜻일까요?","아임 온 더 펜스, 무슨 뜻일까요?"],
   ["아직 고민 중이야","어느 쪽도 못 정함"],["울타리 위에 있어","(직역) 나 울타리 위야"],
   ["On the fence? Get down, it's dangerous!","온 더 펜스? 겟 다운, 잇츠 데인저러스!","울타리 위? 내려와, 위험해!"],
   ["No, I mean I haven't decided yet.","노, 아이 민 아이 해븐트 디사이디드 옛","아니, 아직 못 정했다고."],
   ["on the fence","온 더 펜스 = 결정 못 한 상태","울타리 양쪽 사이에서 망설임"],
   ["on the fence는\n어느 쪽도 못 정한 상태예요","온 더 펜스는 어느 쪽도 못 정한 상태예요"],
   ["직역 ‘울타리 위에 있어’ → 오해!","진짜 울타리 위에\n있는 게 아니에요","진짜 울타리 위에 있는 게 아니에요"],
   ["아직 고민 중 = I'm on the fence","둘 중 못 고를 때\n‘아직 고민 중이야’","둘 중 못 고를 때, 아직 고민 중이야"],
   ["on the는\n‘온더’ 한 번에","온 더는 온더 한 번에"],
   [["I'm","on the","fence."],"아임·온더·펜스"],"아임 온더 펜스",
   "아직 고민 중이야",
   ["Take your time.","테익 유어 타임","천천히 생각해"])

ep("idiom04","market","미드",["Don't beat yourself up.","Don't beat yourself up","돈 비트 유어셀프 업"],
   ["I failed my driving test again.","아이 페일드 마이 드라이빙 테스트 어게인","나 운전면허 시험 또 떨어졌어"],
   ["Hey, don't beat yourself up.","헤이, 돈 비트 유어셀프 업"],
   ["“Don't beat yourself up”\n무슨 뜻일까요?","돈 비트 유어셀프 업, 무슨 뜻일까요?"],
   ["너무 자책하지 마","위로하는 말"],["스스로를 때리지 마","(직역) 너 자신을 때리지 마"],
   ["I would never hit myself!","아이 우드 네버 힛 마이셀프!","내가 날 왜 때려!"],
   ["No, I mean don't blame yourself.","노, 아이 민 돈 블레임 유어셀프","아니, 자책하지 말라고."],
   ["beat yourself up","비트 유어셀프 업 = 자책하다","마음속으로 자신을 때리는 것"],
   ["beat yourself up은\n‘자책하다’라는 뜻이에요","비트 유어셀프 업은 자책하다라는 뜻이에요"],
   ["직역 ‘자신을 때리지 마’ → 오해!","진짜로 때린다는 게\n아니에요","진짜로 때린다는 게 아니에요"],
   ["실수한 친구에게 = Don't beat yourself up","실수한 친구를\n위로할 때 써요","실수한 친구를 위로할 때 써요"],
   ["beat yourself는\n‘비츄어셀프’처럼","비트 유어셀프는 비츄어셀프처럼"],
   [["Don't","beat yourself","up."],"돈·비츄어셀프·업"],"돈 비츄어셀프 업",
   "너무 자책하지 마",
   ["Thanks, that helps.","땡스, 댓 헬프스","고마워, 힘이 된다"])

ep("idiom05","hotel","영드",["It's not my cup of tea.","not my cup of tea","잇츠 낫 마이 컵 오브 티"],
   ["Do you like horror movies?","두 유 라이크 호러 무비즈?","공포영화 좋아해?"],
   ["Not really. It's not my cup of tea.","낫 리얼리. 잇츠 낫 마이 컵 오브 티"],
   ["“not my cup of tea”\n무슨 뜻일까요?","낫 마이 컵 오브 티, 무슨 뜻일까요?"],
   ["내 취향은 아니야","부드럽게 거절"],["내 찻잔이 아니야","(직역) 내 차 한 잔이 아니야"],
   ["Oh, sorry! Where's your cup?","오, 쏘리! 웨어즈 유어 컵?","아, 미안! 네 컵은 어딨어?"],
   ["No, I mean I don't like it.","노, 아이 민 아이 돈트 라이크 잇","아니, 안 좋아한다고."],
   ["cup of tea","컵 오브 티 = 좋아하는 것, 취향","영국식 표현, 주로 not과 함께"],
   ["cup of tea는\n‘좋아하는 것, 취향’이에요","컵 오브 티는 좋아하는 것, 취향이라는 뜻이에요"],
   ["직역 ‘내 찻잔이 아니야’ → 오해!","찻잔 얘기가\n아니에요","찻잔 얘기가 아니에요"],
   ["부드러운 거절 = not my cup of tea","‘싫어’보다 부드럽게\n‘내 취향은 아니야’","싫어보다 부드럽게, 내 취향은 아니야"],
   ["cup of는\n‘커퍼브’처럼 이어서","컵 오브는 커퍼브처럼 이어서"],
   [["It's not","my","cup of","tea."],"잇츠낫·마이·커퍼브·티"],"잇츠 낫 마이 커퍼브 티",
   "내 취향은 아니야",
   ["Fair enough!","페어 이너프!","그럴 수 있지!"])
