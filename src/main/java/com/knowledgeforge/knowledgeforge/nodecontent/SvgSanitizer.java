package com.knowledgeforge.knowledgeforge.nodecontent;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.w3c.dom.Attr;
import org.w3c.dom.Element;
import org.w3c.dom.NamedNodeMap;
import org.w3c.dom.Node;
import org.xml.sax.InputSource;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import java.io.StringReader;
import java.io.StringWriter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/** Board previews come from the browser, so only a small allowlist of SVG survives (whiteboard plan Task 6.1). */
public final class SvgSanitizer {
    private static final Set<String> ELEMENTS = Set.of("svg", "g", "path", "rect", "ellipse", "circle", "line", "polyline",
            "polygon", "text", "tspan", "defs", "style", "clipPath", "mask", "symbol", "use");
    // url(...) that is not a local reference or an embedded font; a backslash could hide one behind a CSS escape
    private static final Pattern BAD_URL = Pattern.compile("url\\(\\s*['\"]?(?!#|data:font/)|\\\\|@import", Pattern.CASE_INSENSITIVE);

    private SvgSanitizer() {
    }

    public static String clean(String svg) {
        org.w3c.dom.Document doc;
        try {
            DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
            f.setNamespaceAware(true);
            f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            f.setFeature("http://xml.org/sax/features/external-general-entities", false);
            f.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            f.setXIncludeAware(false);
            f.setExpandEntityReferences(false);
            var b = f.newDocumentBuilder();
            b.setErrorHandler(new org.xml.sax.helpers.DefaultHandler()); // rejected uploads are a 400, not stderr noise
            doc = b.parse(new InputSource(new StringReader(svg)));
        } catch (Exception e) {
            throw bad("The preview is not valid SVG");
        }
        Element root = doc.getDocumentElement();
        if (!"svg".equals(root.getLocalName())) throw bad("The preview must be an SVG image");
        clean(root);
        try {
            var t = TransformerFactory.newInstance();
            t.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
            t.setAttribute(XMLConstants.ACCESS_EXTERNAL_STYLESHEET, "");
            var out = t.newTransformer();
            out.setOutputProperty(OutputKeys.OMIT_XML_DECLARATION, "yes");
            StringWriter w = new StringWriter();
            out.transform(new DOMSource(root), new StreamResult(w));
            return w.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static void clean(Element el) {
        NamedNodeMap attrs = el.getAttributes();
        List<Attr> drop = new ArrayList<>();
        for (int i = 0; i < attrs.getLength(); i++) {
            Attr a = (Attr) attrs.item(i);
            String name = (a.getLocalName() == null ? a.getName() : a.getLocalName()).toLowerCase(Locale.ROOT);
            String value = a.getValue();
            if (name.startsWith("on") || (name.equals("href") && !value.startsWith("#")) || BAD_URL.matcher(value).find())
                drop.add(a);
        }
        for (Attr a : drop) el.removeAttributeNode(a);

        List<Node> children = new ArrayList<>();
        for (Node c = el.getFirstChild(); c != null; c = c.getNextSibling()) children.add(c);
        for (Node c : children) {
            switch (c.getNodeType()) {
                case Node.ELEMENT_NODE -> {
                    if (ELEMENTS.contains(c.getLocalName())) clean((Element) c);
                    else el.removeChild(c);
                }
                case Node.TEXT_NODE, Node.CDATA_SECTION_NODE -> {
                    // style text is CSS: an outside url() or @import would make the image fetch things
                    if ("style".equals(el.getLocalName()) && BAD_URL.matcher(c.getNodeValue()).find()) el.removeChild(c);
                }
                default -> el.removeChild(c); // comments, processing instructions, entity references
            }
        }
    }

    private static ResponseStatusException bad(String m) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, m);
    }
}
