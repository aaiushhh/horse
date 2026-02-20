import "./Card.css";

export default function Card({ title, icon, children }) {
    return (
        <div className="card">
            {title && (
                <div className="card-title">
                    {icon && <span>{icon}</span>}
                    {title}
                </div>
            )}
            {children}
        </div>
    );
}
