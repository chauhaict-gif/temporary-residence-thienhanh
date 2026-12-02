"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";

type CatalogItem = Record<string, string | number>;
type CatalogResponse = { data?: CatalogItem[] };
type Catalogs = {
  nationalities: CatalogItem[];
  provinces: CatalogItem[];
  reasons: CatalogItem[];
  documents: CatalogItem[];
  residences: CatalogItem[];
};
type Kind = "foreign" | "vietnamese";
type SessionInfo = { connected: boolean; expiresAt?: number; facilityId?: string };

const emptyCatalogs: Catalogs = {
  nationalities: [], provinces: [], reasons: [], documents: [], residences: [],
};

function localDateTime(date: Date) {
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function apiDateTime(value: string) {
  return value ? `${value.replace("T", " ")}:00` : "";
}

async function readPhoto(event: ChangeEvent<HTMLInputElement>, onRead: (value: string) => void) {
  const file = event.target.files?.[0];
  if (!file) return onRead("");
  if (!/^image\/(jpeg|png)$/.test(file.type)) {
    throw new Error("Chỉ hỗ trợ ảnh JPEG hoặc PNG.");
  }
  if (file.size > 5 * 1024 * 1024) throw new Error("Ảnh không được lớn hơn 5 MB.");
  const encoded = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được ảnh."));
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.readAsDataURL(file);
  });
  onRead(encoded);
}

async function fetchCatalogs(): Promise<Catalogs> {
  const response = await fetch("/api/kbtt/catalogs");
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Không tải được danh mục.");
  const unwrap = (key: keyof Catalogs) => (result[key] as CatalogResponse)?.data ?? [];
  return {
    nationalities: unwrap("nationalities"), provinces: unwrap("provinces"),
    reasons: unwrap("reasons"), documents: unwrap("documents"), residences: unwrap("residences"),
  };
}

export default function Home() {
  const [kind, setKind] = useState<Kind>("foreign");
  const [catalogs, setCatalogs] = useState<Catalogs>(emptyCatalogs);
  const [wardCatalog, setWardCatalog] = useState<{ province: string; items: CatalogItem[] }>({ province: "", items: [] });
  const [values, setValues] = useState<Record<string, string>>({});
  const [session, setSession] = useState<SessionInfo>({ connected: false });
  const [loadingCatalogs, setLoadingCatalogs] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const set = (key: string, value: string) => setValues((previous) => ({ ...previous, [key]: value }));

  useEffect(() => {
    let mounted = true;
    void fetchCatalogs().then((result) => {
      if (mounted) setCatalogs(result);
    }).catch((error) => {
      if (mounted) setNotice({ type: "error", text: error instanceof Error ? error.message : "Không tải được danh mục KBTT." });
    }).finally(() => {
      if (mounted) setLoadingCatalogs(false);
    });
    void fetch("/api/kbtt/session").then((response) => response.json()).then(setSession).catch(() => undefined);
    return () => { mounted = false; };
  }, []);

  async function loadCatalogs() {
    setLoadingCatalogs(true);
    try {
      setCatalogs(await fetchCatalogs());
      setNotice({ type: "success", text: "Đã tải lại danh mục KBTT." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Không tải được danh mục KBTT." });
    } finally {
      setLoadingCatalogs(false);
    }
  }

  useEffect(() => {
    if (kind !== "vietnamese" || !values.maTT) return;
    const province = values.maTT;
    const controller = new AbortController();
    void fetch(`/api/kbtt/wards?province=${encodeURIComponent(province)}`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Không tải được phường/xã.");
        setWardCatalog({ province, items: result.data ?? [] });
      })
      .catch((error) => {
        if (error.name !== "AbortError") setNotice({ type: "error", text: error.message || "Không tải được phường/xã." });
      });
    return () => controller.abort();
  }, [kind, values.maTT]);

  function updateField(event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    set(event.target.name, event.target.value);
    if (event.target.name === "maTT") set("maPX", "");
  }

  async function connect() {
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/kbtt/session", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Không kết nối được KBTT.");
      setSession(result);
      setNotice({ type: "success", text: "Đã kết nối tài khoản cơ sở lưu trú với KBTT." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Không kết nối được KBTT." });
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      const response = await fetch("/api/kbtt/session", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Không đăng xuất được KBTT.");
      setSession({ connected: false });
      setNotice({ type: "info", text: "Đã kết thúc phiên KBTT." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Không đăng xuất được KBTT." });
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    const birthDate = values.ngayThangNamSinhStr || "";
    const shared = {
      hoTen: values.hoTen?.trim(),
      gioiTinh: values.gioiTinh,
      ngayDenCsltStr: apiDateTime(values.ngayDenCsltStr),
      ngayDiDuKienStr: apiDateTime(values.ngayDiDuKienStr),
      ...(values.soPhong ? { soPhong: values.soPhong.trim() } : {}),
    };
    const declaration = kind === "foreign"
      ? {
          ...shared,
          quocTich: values.quocTich,
          soHoChieu: values.soHoChieu?.trim(),
          loaiNgayThangNamSinh: values.loaiNgayThangNamSinh,
          ngayThangNamSinhStr: values.loaiNgayThangNamSinh === "Y" ? `${birthDate.slice(0, 4)}-01-01` : birthDate,
          ...(values.anhHoChieuB64 ? { anhHoChieuB64: values.anhHoChieuB64 } : {}),
        }
      : {
          ...shared,
          soDienThoai: values.soDienThoai?.trim(),
          ngayThangNamSinhStr: birthDate,
          ghiChu: values.ghiChu?.trim() || "",
          noiCuTru: Number(values.noiCuTru),
          maTT: values.maTT,
          maPX: values.maPX,
          lyDoCuTru: Number(values.lyDoCuTru),
          lyDoChiTiet: values.lyDoChiTiet?.trim() || "",
          loaiGiayTo: Number(values.loaiGiayTo),
          soGiayTo: values.soGiayTo?.trim(),
          ...(values.anhTruocB64 ? { anhTruocB64: values.anhTruocB64 } : {}),
          ...(values.anhSauB64 ? { anhSauB64: values.anhSauB64 } : {}),
        };
    try {
      const response = await fetch("/api/kbtt/declarations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, declaration }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Không gửi được khai báo.");
      setNotice({ type: "success", text: result.message || "Đã gửi khai báo thành công." });
      const resetNow = new Date();
      setValues({
        ngayDenCsltStr: localDateTime(resetNow),
        ngayDiDuKienStr: localDateTime(new Date(resetNow.getTime() + 24 * 60 * 60 * 1000)),
      });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Không gửi được khai báo." });
    } finally {
      setBusy(false);
    }
  }

  function photoInput(label: string, name: string) {
    return <label className="field photo-field" key={name}>
      <span>{label}<small>Tùy chọn · JPEG/PNG, tối đa 5 MB</small></span>
      <input type="file" accept="image/jpeg,image/png" onChange={(event) => {
        void readPhoto(event, (value) => set(name, value)).catch((error) => setNotice({ type: "error", text: error.message }));
      }} />
    </label>;
  }

  const provinces = catalogs.provinces;
  const wards = wardCatalog.province === values.maTT ? wardCatalog.items : [];
  const wardsLoading = kind === "vietnamese" && Boolean(values.maTT) && wardCatalog.province !== values.maTT;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#top" aria-label="Lưu trú, trang chính">
          <span className="brand-mark">L</span><span><strong>Lưu trú</strong><small>QUẢN LÝ CƠ SỞ</small></span>
        </a>
        <div className="side-label">NGHIỆP VỤ</div>
        <a className="nav-item active" href="#declaration"><span className="nav-icon">▤</span>Khai báo lưu trú</a>
        <a className="nav-item" href="#guide"><span className="nav-icon">ⓘ</span>Hướng dẫn API</a>
        <div className="side-bottom">
          <div className="side-help-icon">?</div>
          <strong>Cần hỗ trợ?</strong>
          <p>Kiểm tra cấu hình API trong file .env của dự án.</p>
        </div>
      </aside>

      <main className="main-content" id="top">
        <header className="topbar">
          <div className="breadcrumb">Nghiệp vụ <span>/</span> <strong>Khai báo lưu trú</strong></div>
          <div className="connection">
            <span className={`status-dot ${session.connected ? "online" : ""}`} />
            <span>{session.connected ? "Đã kết nối KBTT" : "Chưa kết nối KBTT"}</span>
            {session.facilityId && <small>Mã CS: {session.facilityId}</small>}
            {session.connected
              ? <button className="quiet-button" onClick={() => void disconnect()} disabled={busy}>Đăng xuất</button>
              : <button className="connect-button" onClick={() => void connect()} disabled={busy}>{busy ? "Đang kết nối…" : "Kết nối API"}</button>}
          </div>
        </header>

        <div className="page-wrap">
          <section className="page-heading">
            <div className="heading-icon">⌂</div>
            <div><div className="eyebrow">HỆ THỐNG KBTT</div><h1>Khai báo lưu trú</h1>
              <p>Tạo và gửi thông tin lưu trú tới hệ thống Khai báo tạm trú.</p></div>
            <div className="api-badge"><span className="api-badge-dot" /> API KBTT</div>
          </section>

          {notice && <div className={`notice ${notice.type}`} role="status"><span>{notice.type === "success" ? "✓" : notice.type === "error" ? "!" : "i"}</span>{notice.text}<button onClick={() => setNotice(null)} aria-label="Đóng thông báo">×</button></div>}

          <section className="form-card" id="declaration">
            <div className="card-heading">
              <div><h2>Thông tin khai báo</h2><p>Nhập thông tin khách lưu trú theo biểu mẫu KBTT.</p></div>
              <span className="step-label"><span>1</span> Thông tin khách</span>
            </div>
            <div className="type-tabs" role="tablist" aria-label="Loại khai báo">
              <button type="button" role="tab" aria-selected={kind === "foreign"} className={kind === "foreign" ? "selected" : ""} onClick={() => { setKind("foreign"); setNotice(null); }}>
                <span className="tab-icon">◎</span><span><strong>Khách nước ngoài</strong><small>Khai báo tạm trú</small></span>
              </button>
              <button type="button" role="tab" aria-selected={kind === "vietnamese"} className={kind === "vietnamese" ? "selected" : ""} onClick={() => { setKind("vietnamese"); setNotice(null); }}>
                <span className="tab-icon">♧</span><span><strong>Khách Việt Nam</strong><small>Thông báo lưu trú</small></span>
              </button>
            </div>

            <form onSubmit={(event) => void submit(event)}>
              <div className="section-title"><span>01</span><div><strong>Thông tin cá nhân</strong><small>Các trường có dấu * là bắt buộc</small></div></div>
              <div className="form-grid">
                <label className="field span-2"><span>Họ và tên <b>*</b></span><input name="hoTen" value={values.hoTen || ""} onChange={updateField} placeholder="Nhập họ và tên đầy đủ" required autoComplete="name" /></label>
                {kind === "foreign" ? <>
                  <label className="field"><span>Quốc tịch <b>*</b></span><select name="quocTich" value={values.quocTich || ""} onChange={updateField} required><option value="">{loadingCatalogs ? "Đang tải danh mục…" : "Chọn quốc tịch"}</option>{catalogs.nationalities.map((item) => <option key={String(item.maQT)} value={String(item.maQT)}>{String(item.tenQT)}{item.tenQTEn ? ` · ${String(item.tenQTEn)}` : ""}</option>)}</select></label>
                  <label className="field"><span>Số hộ chiếu <b>*</b></span><input name="soHoChieu" value={values.soHoChieu || ""} onChange={updateField} placeholder="Ví dụ: B12345678" required /></label>
                </> : <>
                  <label className="field"><span>Số điện thoại <b>*</b></span><input name="soDienThoai" value={values.soDienThoai || ""} onChange={updateField} placeholder="Nhập số điện thoại" type="tel" required /></label>
                  <label className="field"><span>Loại giấy tờ <b>*</b></span><select name="loaiGiayTo" value={values.loaiGiayTo || ""} onChange={updateField} required><option value="">{loadingCatalogs ? "Đang tải danh mục…" : "Chọn loại giấy tờ"}</option>{catalogs.documents.map((item) => <option key={String(item.id)} value={String(item.id)}>{String(item.name)}</option>)}</select></label>
                  <label className="field"><span>Số giấy tờ <b>*</b></span><input name="soGiayTo" value={values.soGiayTo || ""} onChange={updateField} placeholder="Nhập số giấy tờ" required /></label>
                </>}
                <label className="field"><span>Giới tính <b>*</b></span><select name="gioiTinh" value={values.gioiTinh || ""} onChange={updateField} required><option value="">Chọn giới tính</option><option value="M">Nam</option><option value="F">Nữ</option></select></label>
                {kind === "foreign" && <label className="field"><span>Loại ngày sinh <b>*</b></span><select name="loaiNgayThangNamSinh" value={values.loaiNgayThangNamSinh || "D"} onChange={updateField} required><option value="D">Đầy đủ ngày/tháng/năm</option><option value="Y">Chỉ có năm sinh</option></select></label>}
                <label className="field"><span>{kind === "foreign" && values.loaiNgayThangNamSinh === "Y" ? "Năm sinh" : "Ngày sinh"} <b>*</b></span><input name="ngayThangNamSinhStr" value={values.ngayThangNamSinhStr || ""} onChange={updateField} type={kind === "foreign" && values.loaiNgayThangNamSinh === "Y" ? "number" : "date"} min={kind === "foreign" && values.loaiNgayThangNamSinh === "Y" ? "1900" : undefined} max={kind === "foreign" && values.loaiNgayThangNamSinh === "Y" ? String(new Date().getFullYear()) : undefined} placeholder={kind === "foreign" && values.loaiNgayThangNamSinh === "Y" ? "YYYY" : undefined} required /></label>
              </div>

              {kind === "vietnamese" && <>
                <div className="section-title separated"><span>02</span><div><strong>Địa chỉ cư trú</strong><small>Chọn nơi cư trú và đơn vị hành chính</small></div></div>
                <div className="form-grid">
                  <label className="field"><span>Nơi cư trú <b>*</b></span><select name="noiCuTru" value={values.noiCuTru || ""} onChange={updateField} required><option value="">Chọn nơi cư trú</option>{catalogs.residences.map((item) => <option key={String(item.id)} value={String(item.id)}>{String(item.name)}</option>)}</select></label>
                  <label className="field"><span>Tỉnh/Thành phố <b>*</b></span><select name="maTT" value={values.maTT || ""} onChange={updateField} required><option value="">Chọn tỉnh/thành phố</option>{provinces.map((item) => <option key={String(item.maTT)} value={String(item.maTT)}>{String(item.tenTT)}</option>)}</select></label>
                  <label className="field"><span>Phường/Xã <b>*</b></span><select name="maPX" value={values.maPX || ""} onChange={updateField} required disabled={!values.maTT || wardsLoading}><option value="">{wardsLoading ? "Đang tải…" : "Chọn phường/xã"}</option>{wards.map((item) => <option key={String(item.maPhuongXa)} value={String(item.maPhuongXa)}>{String(item.tenPhuongXa)}</option>)}</select></label>
                  <label className="field"><span>Lý do cư trú <b>*</b></span><select name="lyDoCuTru" value={values.lyDoCuTru || ""} onChange={updateField} required><option value="">Chọn lý do cư trú</option>{catalogs.reasons.map((item) => <option key={String(item.id)} value={String(item.id)}>{String(item.name)}</option>)}</select></label>
                  {values.lyDoCuTru === "20" && <label className="field span-2"><span>Lý do chi tiết</span><input name="lyDoChiTiet" value={values.lyDoChiTiet || ""} onChange={updateField} placeholder="Mô tả lý do cư trú" /></label>}
                </div>
              </>}

              <div className="section-title separated"><span>{kind === "foreign" ? "02" : "03"}</span><div><strong>Thông tin lưu trú</strong><small>Thời gian đến và đi dự kiến tại cơ sở</small></div></div>
              <div className="form-grid">
                <label className="field"><span>Ngày giờ đến <b>*</b></span><input name="ngayDenCsltStr" value={values.ngayDenCsltStr || ""} onChange={updateField} type="datetime-local" required /></label>
                <label className="field"><span>Ngày giờ đi dự kiến <b>*</b></span><input name="ngayDiDuKienStr" value={values.ngayDiDuKienStr || ""} onChange={updateField} type="datetime-local" required /></label>
                <label className="field"><span>Số phòng{kind === "foreign" ? "" : " (nếu cần)"}</span><input name="soPhong" value={values.soPhong || ""} onChange={updateField} placeholder="Nhập số phòng" /></label>
                {kind === "vietnamese" && <label className="field"><span>Ghi chú</span><input name="ghiChu" value={values.ghiChu || ""} onChange={updateField} placeholder="Ghi chú thêm (không bắt buộc)" /></label>}
              </div>

              <div className="section-title separated"><span>{kind === "foreign" ? "03" : "04"}</span><div><strong>Ảnh giấy tờ</strong><small>Ảnh giúp xác minh thông tin nhanh hơn</small></div><span className="optional-chip">TÙY CHỌN</span></div>
              <div className="form-grid photo-grid">
                {kind === "foreign" ? photoInput("Ảnh hộ chiếu", "anhHoChieuB64") : <>{photoInput("Ảnh mặt trước", "anhTruocB64")}{photoInput("Ảnh mặt sau", "anhSauB64")}</>}
              </div>

              <div className="form-footer">
                <div className="secure-note"><span>▣</span><p>Dữ liệu gửi trực tiếp tới API KBTT.<br /><small>Ảnh và thông tin không được lưu vào cơ sở dữ liệu ứng dụng.</small></p></div>
                <button className="submit-button" type="submit" disabled={busy || loadingCatalogs}>{busy ? <><span className="spinner" /> Đang xử lý…</> : <>Gửi khai báo <span>→</span></>}</button>
              </div>
            </form>
          </section>

          <section className="guide-card" id="guide">
            <div className="guide-icon">i</div><div><strong>Trước khi gửi khai báo</strong><p>Hãy kết nối tài khoản API trước. Ngày đến chỉ nhận hôm nay hoặc hôm qua; ngày đi phải cùng hoặc sau ngày đến. Số phòng bắt buộc với một số loại hình cơ sở lưu trú.</p></div>
            <button type="button" onClick={() => void loadCatalogs()} disabled={loadingCatalogs}>{loadingCatalogs ? "Đang tải…" : "Tải lại danh mục ↻"}</button>
          </section>
          <footer className="footer">Tích hợp hệ thống Khai báo tạm trú · Tài liệu API KBTT v1.1</footer>
        </div>
      </main>
    </div>
  );
}
