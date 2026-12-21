import { useEffect, useMemo, useState } from "react";
import {
  Activity, Bell, CalendarClock, CarFront, CheckCircle2, ChevronLeft,
  ClipboardList, Clock3, FileText, Gauge, LayoutDashboard, Menu,
  MessageCircle, Plus, Search, Settings, Users, Wrench, Pencil, Archive, Eye
} from "lucide-react";

type VehicleStatus = "متاحة" | "مؤجرة" | "صيانة" | "مؤرشفة";
type Vehicle = { id: string; plate: string; name: string; status: VehicleStatus; km: number; due: string; createdAt?: string; updatedAt?: string; archivedAt?: string | null };

type ApiVehicle = {
  id: string;
  plateNumber: string;
  name: string;
  status: string;
  odometerKm: number | string;
  dueAt: string | null;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string | null;
};

const tasks = [
  { time: "09:00", title: "متابعة موعد تسليم السيارة", detail: "شانجان السفن · م س 1234", state: "مستحق الآن" },
  { time: "10:30", title: "الاتصال بالعميل لتأكيد الاستلام", detail: "ملف العميل #C-104", state: "قادم" },
  { time: "12:00", title: "متابعة صيانة دورية", detail: "إم جي 5 · م س 3091", state: "قادم" }
];

function mapVehicle(row: ApiVehicle): Vehicle {
  return {
    id: row.id,
    plate: row.plateNumber,
    name: row.name,
    status: row.status === "rented" ? "مؤجرة" : row.status === "maintenance" ? "صيانة" : row.status === "archived" ? "مؤرشفة" : "متاحة",
    km: Number(row.odometerKm),
    due: row.dueAt ?? "—",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    archivedAt: row.archivedAt
  };
}

function App() {
  const [active, setActive] = useState("نظرة عامة");
  const [query, setQuery] = useState("");
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [vehiclesError, setVehiclesError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newPlate, setNewPlate] = useState("");
  const [newName, setNewName] = useState("");
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [editPlate, setEditPlate] = useState("");
  const [editName, setEditName] = useState("");
  const [editStatus, setEditStatus] = useState<VehicleStatus>("متاحة");
  const [editKm, setEditKm] = useState("0");
  const [editDue, setEditDue] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [archivedVehicles, setArchivedVehicles] = useState<ApiVehicle[]>([]);
  const [archivedLoading, setArchivedLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetch("/api/vehicles").then(async (response) => {
      if (!response.ok) throw new Error("تعذر تحميل السيارات من قاعدة البيانات.");
      const result = await response.json();
      return result.data as ApiVehicle[];
    }).then((rows) => {
      if (!mounted) return;
      setVehicles(rows.map(mapVehicle));
      setVehiclesError("");
    }).catch((error: Error) => { if (mounted) setVehiclesError(error.message); })
      .finally(() => { if (mounted) setVehiclesLoading(false); });
    return () => { mounted = false; };
  }, []);

  async function toggleArchived() {
    const next = !showArchived;
    setShowArchived(next);
    if (next && archivedVehicles.length === 0) {
      setArchivedLoading(true);
      try {
        const response = await fetch("/api/vehicles?includeArchived=true");
        if (!response.ok) throw new Error("تعذر تحميل سجل السيارات المؤرشفة.");
        const result = await response.json();
        setArchivedVehicles((result.data as ApiVehicle[]).filter((row) => row.status === "archived"));
      } catch (error) {
        setVehiclesError(error instanceof Error ? error.message : "تعذر تحميل سجل الأرشيف.");
      } finally {
        setArchivedLoading(false);
      }
    }
  }

  const filteredVehicles = useMemo(() => vehicles.filter((vehicle) =>
    [vehicle.name, vehicle.plate, vehicle.status].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [vehicles, query]);

  const available = vehicles.filter((v) => v.status === "متاحة").length;
  const rented = vehicles.filter((v) => v.status === "مؤجرة").length;
  const maintenance = vehicles.filter((v) => v.status === "صيانة").length;

  function addVehicle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newPlate.trim() || !newName.trim()) return;
    fetch("/api/vehicles", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plateNumber: newPlate.trim(), name: newName.trim(), odometerKm: 0 })
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(response.status === 409 ? "رقم اللوحة مسجل مسبقاً." : "تعذرت إضافة السيارة.");
      setVehicles((current) => [mapVehicle(result.data as ApiVehicle), ...current]);
      setNewPlate("");
      setNewName("");
      setShowAdd(false);
      setVehiclesError("");
    }).catch((error: Error) => setVehiclesError(error.message));
  }

  function openEdit(vehicle: Vehicle) {
    setEditingVehicle(vehicle);
    setEditPlate(vehicle.plate);
    setEditName(vehicle.name);
    setEditStatus(vehicle.status);
    setEditKm(String(vehicle.km));
    setEditDue(vehicle.due === "—" ? "" : vehicle.due.slice(0, 10));
    setVehiclesError("");
  }

  function saveVehicle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingVehicle || !editPlate.trim() || !editName.trim()) return;
    const status = editStatus === "مؤجرة" ? "rented" : editStatus === "صيانة" ? "maintenance" : "available";
    fetch("/api/vehicles/" + editingVehicle.id, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        plateNumber: editPlate.trim(),
        name: editName.trim(),
        status,
        odometerKm: Number(editKm),
        dueAt: editDue || null
      })
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) throw new Error("رقم اللوحة مستخدم في سيارة أخرى.");
        if (response.status === 400) throw new Error("تحقق من رقم العداد وتاريخ المتابعة.");
        throw new Error("تعذر حفظ تعديلات السيارة.");
      }
      const updated = mapVehicle(result.data as ApiVehicle);
      setVehicles((current) => current.map((vehicle) => vehicle.id === updated.id ? updated : vehicle));
      setEditingVehicle(null);
      setVehiclesError("");
    }).catch((error: Error) => setVehiclesError(error.message));
  }

  function archiveVehicle(vehicle: Vehicle) {
    const confirmed = window.confirm("هل تريد أرشفة السيارة " + vehicle.name + "؟ ستختفي من قائمة الأسطول النشط مع الاحتفاظ بسجلها.");
    if (!confirmed) return;
    fetch("/api/vehicles/" + vehicle.id, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "archived" })
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error("تعذرت أرشفة السيارة.");
      setArchivedVehicles((current) => [result.data as ApiVehicle, ...current.filter((item) => item.id !== vehicle.id)]);
      setVehicles((current) => current.filter((item) => item.id !== vehicle.id));
      setVehiclesError("");
    }).catch((error: Error) => setVehiclesError(error.message));
  }

  const nav = [
    { label: "نظرة عامة", icon: LayoutDashboard },
    { label: "السيارات", icon: CarFront },
    { label: "العملاء", icon: Users },
    { label: "المهام والمواعيد", icon: ClipboardList },
    { label: "العقود والإيصالات", icon: FileText },
    { label: "الصيانة", icon: Wrench }
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><CarFront size={22} /></div><div><strong>مِحور</strong><small>إدارة مكتب التأجير</small></div></div>
        <div className="office-label">مساحة العمل <span>تجريبية</span></div>
        <nav>{nav.map(({ label, icon: Icon }) => <button key={label} className={active === label ? "nav-item active" : "nav-item"} onClick={() => setActive(label)}><Icon size={18} /><span>{label}</span>{active === label && <ChevronLeft size={16} className="nav-arrow" />}</button>)}</nav>
        <div className="sidebar-bottom"><button className="nav-item" onClick={() => setActive("الإعدادات")}><Settings size={18}/><span>الإعدادات</span></button><div className="user-chip"><div className="avatar">م</div><div><strong>مدير المكتب</strong><small>حساب المالك</small></div><span className="online-dot"/></div></div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="mobile-brand"><Menu size={20}/><strong>مِحور</strong></div>
          <div className="breadcrumb">مساحة العمل <ChevronLeft size={14}/> <strong>{active}</strong></div>
          <div className="top-actions"><span className="today-label">الأحد، ٢١ ديسمبر ٢٠٢٦</span><button className="icon-button" aria-label="الإشعارات"><Bell size={18}/><i/></button><div className="avatar">م</div></div>
        </header>

        <div className="content">
          <section className="welcome-row"><div><div className="eyebrow">لوحة متابعة المكتب</div><h1>صباح الخير، مدير المكتب <span>👋</span></h1><p>هذه صورة سريعة لما يجري في مكتبك اليوم.</p></div><button className="primary-button" onClick={() => setShowAdd(true)}><Plus size={17}/> إضافة سيارة</button></section>

          <section className="stats-grid">
            <Stat icon={<CarFront/>} label="إجمالي السيارات" value={vehicles.length.toString()} note="ضمن الأسطول المسجل" tone="blue"/>
            <Stat icon={<CheckCircle2/>} label="سيارات متاحة" value={available.toString()} note="جاهزة للتأجير" tone="green"/>
            <Stat icon={<Activity/>} label="سيارات مؤجرة" value={rented.toString()} note="لدى العملاء حالياً" tone="purple"/>
            <Stat icon={<Wrench/>} label="في الصيانة" value={maintenance.toString()} note="تحتاج إلى متابعة" tone="orange"/>
          </section>

          <section className="main-grid">
            <div className="panel fleet-panel">
              <div className="panel-heading"><div><h2>حالة الأسطول</h2><p>متابعة السيارات المسجلة وحالتها الحالية</p></div><button className="text-button" onClick={() => setActive("السيارات")}>عرض الكل <ChevronLeft size={15}/></button></div>
              <div className="table-tools"><div className="search-box"><Search size={16}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث عن سيارة أو لوحة..." /></div><span className="muted-count">{filteredVehicles.length} سيارات</span></div>
              {vehiclesLoading && <div className="empty-state">جارٍ تحميل السيارات من قاعدة البيانات...</div>}
              {vehiclesError && <div className="error-state" role="alert">{vehiclesError}</div>}
              <div className="table-wrap"><table><thead><tr><th>السيارة</th><th>رقم اللوحة</th><th>الحالة</th><th>قراءة العداد</th><th>المتابعة</th><th>الإجراءات</th></tr></thead><tbody>{filteredVehicles.map((v) => <tr key={v.id}><td><div className="vehicle-name"><div className="car-icon"><CarFront size={18}/></div><strong>{v.name}</strong></div></td><td className="plate">{v.plate}</td><td><Status status={v.status}/></td><td>{v.km.toLocaleString("en-US")} كم</td><td className="due-cell">{v.due}</td><td><div className="row-actions"><button type="button" className="row-action" onClick={() => setSelectedVehicle(v)} aria-label={"تفاصيل " + v.name} title="التفاصيل"><Eye size={14}/></button><button type="button" className="row-action" onClick={() => openEdit(v)} aria-label={"تعديل " + v.name} title="تعديل"><Pencil size={14}/></button><button type="button" className="row-action archive-action" onClick={() => archiveVehicle(v)} aria-label={"أرشفة " + v.name} title="أرشفة"><Archive size={14}/></button></div></td></tr>)}</tbody></table>{filteredVehicles.length === 0 && !vehiclesLoading && <div className="empty-state">لا توجد نتائج مطابقة للبحث.</div>}</div>
              <div className="demo-note">بيانات السيارات تُقرأ وتُحفظ عبر API في PostgreSQL.</div>
              <div className="archive-toolbar"><button type="button" className="outline-button" onClick={toggleArchived}><Archive size={14}/>{showArchived ? "إخفاء سجل الأرشيف" : "عرض سجل السيارات المؤرشفة"}</button></div>
              {showArchived && <section className="archive-section"><div className="panel-heading"><div><h2>سجل السيارات المؤرشفة</h2><p>سجلات محفوظة للرجوع إليها ولا تدخل ضمن الأسطول النشط.</p></div><span className="muted-count">{archivedVehicles.length} سيارة</span></div>{archivedLoading ? <div className="empty-state">جارٍ تحميل الأرشيف...</div> : archivedVehicles.length === 0 ? <div className="empty-state">لا توجد سيارات مؤرشفة.</div> : <div className="table-wrap"><table><thead><tr><th>السيارة</th><th>رقم اللوحة</th><th>العداد</th><th>تاريخ الأرشفة</th><th>التفاصيل</th></tr></thead><tbody>{archivedVehicles.map((row) => <tr key={row.id}><td>{row.name}</td><td className="plate">{row.plateNumber}</td><td>{Number(row.odometerKm).toLocaleString("en-US")} كم</td><td>{row.archivedAt ? new Date(row.archivedAt).toLocaleString("ar-OM") : "—"}</td><td><button type="button" className="row-action" title="التفاصيل" aria-label={"تفاصيل " + row.name} onClick={() => setSelectedVehicle(mapVehicle(row))}><Eye size={14}/></button></td></tr>)}</tbody></table></div>}</section>}
            </div>

            <div className="panel tasks-panel">
              <div className="panel-heading"><div><h2>مهام اليوم</h2><p>ما يحتاج إلى انتباه الموظف</p></div><span className="task-count">{tasks.length} مهام</span></div>
              <div className="task-list">{tasks.map((task) => <div className="task-row" key={task.time}><div className="task-time">{task.time}</div><div className="task-marker"><i/></div><div className="task-copy"><strong>{task.title}</strong><small>{task.detail}</small><span className={task.state === "مستحق الآن" ? "task-state urgent" : "task-state"}>{task.state}</span></div></div>)}</div>
              <button className="outline-button" onClick={() => setActive("المهام والمواعيد")}>فتح جدول المهام <ChevronLeft size={15}/></button>
            </div>
          </section>

          <section className="bottom-grid">
            <div className="panel quick-panel"><div className="panel-heading"><div><h2>اختصارات العمل</h2><p>الوصول السريع إلى العمليات اليومية</p></div></div><div className="quick-actions"><Quick icon={<Users/>} label="ملف عميل جديد" onClick={() => setActive("العملاء")}/><Quick icon={<FileText/>} label="تسجيل عقد" onClick={() => setActive("العقود والإيصالات")}/><Quick icon={<CalendarClock/>} label="موعد تسليم أو استلام" onClick={() => setActive("المهام والمواعيد")}/><Quick icon={<MessageCircle/>} label="متابعة تواصل" onClick={() => setActive("العملاء")}/></div></div>
            <div className="panel health-panel"><div className="panel-heading"><div><h2>تنبيهات المتابعة</h2><p>مؤشرات تحتاج إلى مراجعة</p></div></div><div className="health-item"><span className="health-icon orange"><Clock3 size={17}/></span><div><strong>مواعيد تسليم واستلام</strong><small>تأكد من إغلاق المهام في وقتها.</small></div></div><div className="health-item"><span className="health-icon blue"><Gauge size={17}/></span><div><strong>قراءات عداد السيارات</strong><small>حدّث الكيلومترات لمتابعة الصيانة الدورية.</small></div></div></div>
          </section>
          <footer>مِحور · نظام متابعة أعمال مكتب تأجير السيارات <span>نسخة تأسيسية 0.1.0</span></footer>
        </div>
      </main>

      {showAdd && <div className="modal-backdrop" onClick={() => setShowAdd(false)}><form className="modal" onSubmit={addVehicle} onClick={(e) => e.stopPropagation()}><div className="modal-head"><div><h2>إضافة سيارة للأسطول</h2><p>أدخل البيانات الأساسية كبداية.</p></div><button type="button" className="close-button" onClick={() => setShowAdd(false)}>×</button></div><label>اسم السيارة وطرازها<input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="مثال: تويوتا كورولا 2025" required/></label><label>رقم اللوحة<input value={newPlate} onChange={(e) => setNewPlate(e.target.value)} placeholder="مثال: م س 1234" required/></label><div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setShowAdd(false)}>إلغاء</button><button className="primary-button" type="submit"><Plus size={16}/> إضافة السيارة</button></div><small className="modal-note">سيتم حفظ السيارة في PostgreSQL عبر واجهة API.</small></form></div>}

      {selectedVehicle && <div className="modal-backdrop" onClick={() => setSelectedVehicle(null)}><section className="modal detail-modal" onClick={(e) => e.stopPropagation()}><div className="modal-head"><div><h2>تفاصيل السيارة</h2><p>{selectedVehicle.name} · {selectedVehicle.plate}</p></div><button type="button" className="close-button" onClick={() => setSelectedVehicle(null)}>×</button></div><div className="detail-grid"><div><small>الحالة</small><strong>{selectedVehicle.status}</strong></div><div><small>قراءة العداد</small><strong>{selectedVehicle.km.toLocaleString("en-US")} كم</strong></div><div><small>موعد المتابعة</small><strong>{selectedVehicle.due}</strong></div><div><small>تاريخ التسجيل</small><strong>{selectedVehicle.createdAt ? new Date(selectedVehicle.createdAt).toLocaleString("ar-OM") : "—"}</strong></div><div><small>آخر تحديث</small><strong>{selectedVehicle.updatedAt ? new Date(selectedVehicle.updatedAt).toLocaleString("ar-OM") : "—"}</strong></div>{selectedVehicle.archivedAt && <div><small>تاريخ الأرشفة</small><strong>{new Date(selectedVehicle.archivedAt).toLocaleString("ar-OM")}</strong></div>}</div><div className="modal-actions">{selectedVehicle.status !== "مؤرشفة" && <button type="button" className="cancel-button" onClick={() => { setSelectedVehicle(null); openEdit(selectedVehicle); }}>تعديل البيانات</button>}<button type="button" className="primary-button" onClick={() => setSelectedVehicle(null)}>إغلاق</button></div></section></div>}

      {editingVehicle && <div className="modal-backdrop" onClick={() => setEditingVehicle(null)}><form className="modal" onSubmit={saveVehicle} onClick={(e) => e.stopPropagation()}><div className="modal-head"><div><h2>تعديل بيانات السيارة</h2><p>سيتم حفظ التعديلات في قاعدة البيانات.</p></div><button type="button" className="close-button" onClick={() => setEditingVehicle(null)}>×</button></div><label>اسم السيارة وطرازها<input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} required/></label><label>رقم اللوحة<input value={editPlate} onChange={(e) => setEditPlate(e.target.value)} required/></label><label>الحالة<select value={editStatus} onChange={(e) => setEditStatus(e.target.value as VehicleStatus)}><option value="متاحة">متاحة</option><option value="مؤجرة">مؤجرة</option><option value="صيانة">صيانة</option></select></label><label>قراءة العداد بالكيلومتر<input type="number" min="0" step="1" value={editKm} onChange={(e) => setEditKm(e.target.value)} required/></label><label>موعد المتابعة<input type="date" value={editDue} onChange={(e) => setEditDue(e.target.value)}/></label><div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setEditingVehicle(null)}>إلغاء</button><button className="primary-button" type="submit"><CheckCircle2 size={16}/> حفظ التعديلات</button></div></form></div>}
    </div>
  );
}

function Stat({ icon, label, value, note, tone }: { icon: React.ReactNode; label: string; value: string; note: string; tone: string }) {
  return <div className="stat-card"><div className={"stat-icon " + tone}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div>;
}
function Status({ status }: { status: VehicleStatus }) { return <span className={"status status-" + (status === "متاحة" ? "available" : status === "مؤجرة" ? "rented" : "maintenance")}><i/>{status}</span>; }
function Quick({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) { return <button className="quick-action" onClick={onClick}><span>{icon}</span><strong>{label}</strong><ChevronLeft size={15}/></button>; }

export default App;
