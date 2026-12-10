// Shown for the split second while a page's code downloads
function PageLoader() {
    return (
        <div className="page-loader" role="status" aria-label="Loading">
            <span className="brand__mark page-loader__mark" />
        </div>
    );
}

export default PageLoader;
