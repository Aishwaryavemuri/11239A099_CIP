const Header = ({ showBrand = true }) => {
  return (
    <div className="page-header">
      {showBrand && (
        <div className="brand-name">
          <span className="brand-icon">🏪</span>
          <div>
            <strong>VeggieKart</strong>
          </div>
        </div>
      )}
    </div>
  );
};

export default Header;
