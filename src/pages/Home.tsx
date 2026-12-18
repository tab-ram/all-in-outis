export {default} from './Dashboard';
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Check,
} from "lucide-react";
import { useSpace, request } from "../Shell";
import {shelf,visibleName,attached,toggleModule} from '../circuit-model';
import EraseButton from '../EraseButton';
export function Editor() {
  const { id } = useParams(),
    { groups, save } = useSpace(),
    g = groups.find((x) => x.id === id);
  const [name, setName] = useState(g?.name || ""),
    [list, setList] = useState<number[]>(g?.modules || []),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const nav = useNavigate();
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("SOMEBODY의 이름을 입력해 주세요.");
      document.getElementById("nickname")?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result=await request(id ? "/" + id : "", {
          method: id ? "PUT" : "POST",
          body: JSON.stringify({ name, modules: list }),
        });save(result);
      nav('/?space='+result.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (id && !g) return <p>SOMEBODY를 찾지 못했어요.</p>;
  return (
    <>
      <Link className="back" to="/">
        <ArrowLeft size={15} /> 목록으로
      </Link>
      <div className="pagehead">
        <h1>SOMEBODY {id ? "편집" : "만들기"}</h1>
        <p>{id?'함께 쓸 모듈을 골라 보세요.':'SOMEBODY는 모듈을 묶어 만든 나의 캐릭터예요.'}</p>
      </div>
      <form className="editor" onSubmit={submit}>
        <label htmlFor="nickname">SOMEBODY 이름 *</label>
        <input
          id="nickname"
          name="nickname"
          autoComplete="off"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="이름을 입력해 주세요"
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <fieldset>
          <legend>
            기본 모듈 <small>선택 사항</small>
          </legend>
          <p>선택을 해제해도 기록은 남아요. 다시 선택하면 복구돼요.</p>
          <div className="choices">
            {shelf.map(i => (
              <label key={i}>
                <input
                  type="checkbox"
                  checked={attached(list,i)}
                  onChange={() =>
                    setList(a=>toggleModule(a,i))
                  }
                />
                {visibleName[i]}
              </label>
            ))}
          </div>
        </fieldset>
        <button className="solid" disabled={busy}>
          <Check size={17} />
          {busy ? "저장하는 중…" : "저장"}
        </button>
      </form>
      {g&&<EraseButton kind="group" gid={g.id}/>}
    </>
  );
}
