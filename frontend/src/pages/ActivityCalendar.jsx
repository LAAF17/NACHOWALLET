import { useState, useEffect } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/client.js";

function ActivityCalendar({ onClose }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchActivities = async () => {
      setLoading(true);
      try {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth() + 1;
        const res = await api.get(`/wallet/activity-calendar?year=${year}&month=${month}`);
        setActivities(res.data);
      } catch (err) {
        console.error("Error fetching activities", err);
      } finally {
        setLoading(false);
      }
    };
    fetchActivities();
  }, [currentDate]);

  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));

  const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

  const daysInMonth = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());
  const firstDay = getFirstDayOfMonth(currentDate.getFullYear(), currentDate.getMonth());

  const days = [];
  for (let i = 0; i < firstDay; i++) {
    days.push(null);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }

  const getActivityClass = (day) => {
    if (!day) return "calendarDay--empty";
    
    const formattedDate = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const activity = activities.find(a => a.date === formattedDate);
    const count = activity ? activity.loginCount : 0;

    if (count === 0) return "calendarDay--normal";
    if (count >= 1 && count < 3) return "calendarDay--low";
    if (count >= 3 && count <= 5) return "calendarDay--medium";
    if (count > 5) return "calendarDay--high";
    return "calendarDay--normal";
  };

  const isToday = (day) => {
    if (!day) return false;
    const today = new Date();
    return today.getDate() === day && 
           today.getMonth() === currentDate.getMonth() && 
           today.getFullYear() === currentDate.getFullYear();
  };

  const monthNames = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

  return (
    <div className="cashModal surface-enter" style={{ maxWidth: "500px", width: "100%" }}>
      <header className="cashModal__header">
        <h1>Historial de Actividad</h1>
        <button
          type="button"
          className="cashModal__closeBtn"
          onClick={onClose}
          aria-label="Cerrar"
        >
          ✕
        </button>
      </header>

        <div className="calendarHeader">
          <button onClick={prevMonth} className="backIconBtn"><ChevronLeft size={20} /></button>
          <h2>{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</h2>
          <button onClick={nextMonth} className="backIconBtn"><ChevronRight size={20} /></button>
        </div>

        <div className="calendarGrid">
          <div className="calendarDayLabel">Dom</div>
          <div className="calendarDayLabel">Lun</div>
          <div className="calendarDayLabel">Mar</div>
          <div className="calendarDayLabel">Mié</div>
          <div className="calendarDayLabel">Jue</div>
          <div className="calendarDayLabel">Vie</div>
          <div className="calendarDayLabel">Sáb</div>

          {days.map((day, index) => (
            <div 
              key={index} 
              className={`calendarDay ${getActivityClass(day)} ${isToday(day) ? 'calendarDay--today' : ''}`}
            >
              {day || ""}
            </div>
          ))}
        </div>

        <div className="calendarLegend">
          <div className="legendItem"><span className="legendColor legendNormal"></span> Sin actividad</div>
          <div className="legendItem"><span className="legendColor legendLow"></span> 1-2 logins</div>
          <div className="legendItem"><span className="legendColor legendMedium"></span> 3-5 logins</div>
          <div className="legendItem"><span className="legendColor legendHigh"></span> +5 logins</div>
        </div>
      </div>
  );
}

export default ActivityCalendar;
